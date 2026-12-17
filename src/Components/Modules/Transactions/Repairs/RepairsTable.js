import React, { useEffect, useState, useMemo } from "react";
import { Row, Col, Modal, Button, Form, Table } from "react-bootstrap";
import DataTable from "../../../Pages/InputField/TableLayout";
import baseURL from "../../../../Url/NodeBaseURL";
import axios from "axios";
import { FaTrash, FaEdit, FaEye } from "react-icons/fa";
import EditRepairForm from "./EditRepairForm";
import "./RepairsTable.css";
import { useLocation, useNavigate } from "react-router-dom";
import PDFLayout from "./Invoice";
import { pdf } from "@react-pdf/renderer";
import Swal from "sweetalert2";
import InvoicePDFLayout from "./TaxInvoiceA4";
import RepairWorkerInvoice from "./RepairWorkerInvoice"; // worker copy of invoice
import usePermission from "../../../../Components/hooks/usePermissions";

// Account group used to list workers.
const WORKER_GROUP = "Employee Compensation";

const EMPTY_ASSIGNED = {
  item_name: "",
  purity: "",
  qty: "",
  weight: "",
  rate_type: "",
  rate: "",
  amount: "",
};

const downloadBlob = (blob, fileName) => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const RepairsTable = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [repairs, setRepairs] = useState([]);
  const [assignedRepairDetails, setAssignedRepairDetails] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editshowModal, seteditShowModal] = useState(false);
  const [showReceiveModal, setShowReceiveModal] = useState(false);
  const [selectedRepair, setSelectedRepair] = useState(null);
  const { mobile } = location.state || {};
  const initialSearchValue = location.state?.mobile || "";
  const [editData, setEditData] = useState(null);
  const [assignedData, setAssignedData] = useState(EMPTY_ASSIGNED);
  const [tempTableData, setTempTableData] = useState([]);
  const [mcForRepair, setMcForRepair] = useState("");
  const [totalAmount, setTotalAmount] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [editIndex, setEditIndex] = useState(null);
  const [isModalOpen, setModalOpen] = useState(false);
  const [repairDetails, setRepairDetails] = useState(null);
  const [isReceiving, setIsReceiving] = useState(false);

  // workers list + selected worker for each modal
  const [workers, setWorkers] = useState([]);
  const [assignWorkerId, setAssignWorkerId] = useState("");
  const [receiveWorkerId, setReceiveWorkerId] = useState("");

  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    loading: permissionLoading,
  } = usePermission("repairs");

  useEffect(() => {
    if (mobile) console.log("Selected Mobile from Dashboard:", mobile);
  }, [mobile]);

  const fetchRepairs = async () => {
    try {
      const response = await axios.get(`${baseURL}/get/repairs`);
      setRepairs(response.data);
    } catch (error) {
      console.error("Error fetching repairs:", error);
    }
  };

  const fetchAssignedRepairDetails = async () => {
    try {
      const response = await axios.get(`${baseURL}/assigned-repairdetails`);
      setAssignedRepairDetails(response.data);
    } catch (error) {
      console.error("Error fetching assigned repair details:", error);
    }
  };

  const fetchWorkers = async () => {
    try {
      const response = await axios.get(`${baseURL}/get/account-details`);
      setWorkers(
        response.data.filter((acc) => acc.account_group === WORKER_GROUP)
      );
    } catch (error) {
      console.error("Error fetching workers:", error);
    }
  };

  useEffect(() => {
    fetchRepairs();
    fetchAssignedRepairDetails();
    fetchWorkers();
  }, []);

  // FIX: keep selectedRepair in sync with the freshly fetched repairs list
  useEffect(() => {
    setSelectedRepair((prev) => {
      if (!prev) return prev;
      const fresh = repairs.find((r) => r.repair_id === prev.repair_id);
      return fresh || prev;
    });
  }, [repairs]);

  const getWorker = (id) =>
    workers.find((w) => String(w.account_id) === String(id));

  /* ----------------------- status dropdown actions ----------------------- */
  const handleActionChange = async (repairId, action) => {
    if (!canEdit) return;

    const repair = repairs.find((r) => r.repair_id === repairId);

    if (action === "Assign to Workshop") {
      setSelectedRepair(repair);
      setAssignWorkerId(repair?.worker_id || "");
      setShowModal(true);
    } else if (action === "Receive from Workshop") {
      setSelectedRepair(repair);
      setReceiveWorkerId(repair?.worker_id || "");
      setMcForRepair(""); // reset so a previous repair's MC doesn't leak in
      setShowReceiveModal(true);
    } else if (action === "Delivered to Customer") {
      try {
        if (!repair) {
          console.error("Repair data not found!");
          return;
        }
        await updateRepairStatus(repairId, "Delivered to Customer");

        const pdfDoc = <PDFLayout formData={repair} />;
        const blob = await pdf(pdfDoc).toBlob();
        downloadBlob(blob, `Repair_${repair.repair_no}_Delivery.pdf`);

        fetchRepairs();
      } catch (error) {
        console.error("PDF Download Failed:", error);
        alert("Failed to generate PDF. Please check the console for details.");
      }
    }
  };

  const updateRepairStatus = async (repairId, status) => {
    try {
      const response = await fetch(`${baseURL}/update-status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repairId, status }),
      });
      if (!response.ok) console.error("Failed to update repair status");
    } catch (error) {
      console.error("Error updating repair status:", error);
    }
  };

  /* ----------------------- assign modal (temp table) ----------------------- */
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    const newData = { ...assignedData, [name]: value };

    if (["qty", "weight", "rate_type", "rate"].includes(name)) {
      if (newData.rate_type === "Rate per Qty" && newData.qty && newData.rate) {
        newData.amount = newData.qty * newData.rate;
      } else if (
        newData.rate_type === "Rate for Weight" &&
        newData.weight &&
        newData.rate
      ) {
        newData.amount = newData.weight * newData.rate;
      } else {
        newData.amount = "";
      }
    }
    setAssignedData(newData);
  };

  const persistTemp = (rows) => {
    setTempTableData(rows);
    localStorage.setItem("tempTableData", JSON.stringify(rows));
  };

  const handleAddToTable = () => {
    persistTemp([...tempTableData, assignedData]);
    setAssignedData(EMPTY_ASSIGNED);
  };

  const handleEdit = (index) => {
    setAssignedData(tempTableData[index]);
    setIsEditing(true);
    setEditIndex(index);
  };

  const handleUpdate = () => {
    const updatedData = [...tempTableData];
    updatedData[editIndex] = assignedData;
    persistTemp(updatedData);
    setAssignedData(EMPTY_ASSIGNED);
    setIsEditing(false);
    setEditIndex(null);
  };

  const handleDeleteTempData = (index) => {
    persistTemp(tempTableData.filter((_, i) => i !== index));
  };

  useEffect(() => {
    const storedData = localStorage.getItem("tempTableData");
    if (storedData) setTempTableData(JSON.parse(storedData));
  }, []);

  const handleSubmit = async () => {
    if (!assignWorkerId) {
      alert("Please select a worker.");
      return;
    }
    if (tempTableData.length === 0) {
      alert("Please add at least one assigned item.");
      return;
    }
    try {
      const requestData = tempTableData.map((data) => ({
        ...data,
        repair_id: selectedRepair.repair_id,
        worker_id: Number(assignWorkerId),
        worker_mobile: getWorker(assignWorkerId)?.mobile || null,
      }));
      await axios.post(`${baseURL}/assign/repairdetails`, requestData);
      alert("Repair Details assigned successfully!");
      setTempTableData([]);
      setAssignWorkerId("");
      localStorage.removeItem("tempTableData");
      setShowModal(false);
      fetchRepairs();
      fetchAssignedRepairDetails();
    } catch (error) {
      console.error("Error submitting data:", error);
    }
  };

  const handleDelete = (id) => {
    if (!canDelete) return;
    if (window.confirm("Are you sure you want to delete this item?")) {
      deleteRepairRecord(id);
    }
  };

  // FIX: waits for the DB delete, then reloads both lists
  const deleteRepairRecord = async (id) => {
    try {
      await axios.delete(`${baseURL}/assigned-repairdetails/${id}`);
      await refreshData();
    } catch (error) {
      console.error("Error deleting repair:", error);
      alert("Failed to delete. Please try again.");
    }
  };

  /* ----------------------------- receive modal ----------------------------- */
  const assignedForSelected = useMemo(
    () =>
      selectedRepair
        ? assignedRepairDetails.filter(
            (r) => String(r.repair_id) === String(selectedRepair.repair_id)
          )
        : [],
    [assignedRepairDetails, selectedRepair]
  );

  const grossWtAfterRepair = useMemo(() => {
    if (!selectedRepair) return 0;
    return (
      Number(selectedRepair.gross_weight || 0) -
      Number(selectedRepair.estimated_dust || 0) +
      assignedForSelected.reduce((t, r) => t + Number(r.weight || 0), 0)
    );
  }, [selectedRepair, assignedForSelected]);

  useEffect(() => {
    if (selectedRepair) {
      const fetchedTotal = assignedForSelected.reduce(
        (t, r) => t + Number(r.amount || 0),
        0
      );
      setTotalAmount(fetchedTotal + Number(mcForRepair || 0));
    }
  }, [mcForRepair, selectedRepair, assignedForSelected]);

  const handleReceiveInputChange = (e) => {
    if (e.target.name === "mc_for_repair") setMcForRepair(e.target.value);
  };

  // Marks the repair as received ONLY. Repairs are no longer posted to the
  // opening_tags_entry (stock) table.
  const handleReceiveSubmit = async () => {
    if (!selectedRepair || isReceiving) return;

    if (!receiveWorkerId) {
      alert("Please select a worker.");
      return;
    }

    const mc = Number(mcForRepair || 0);
    const totalAmt =
      assignedForSelected.reduce((t, r) => t + Number(r.amount || 0), 0) + mc;
    const worker = getWorker(receiveWorkerId);

    setIsReceiving(true);
    try {
      await axios.put(`${baseURL}/repairs/${selectedRepair.repair_id}`, {
        repair_id: selectedRepair.repair_id,
        gross_wt_after_repair: grossWtAfterRepair,
        mc_for_repair: mc,
        total_amt: totalAmt,
        worker_id: Number(receiveWorkerId),
        worker_mobile: worker?.mobile || null,
      });

      alert("Received from Workshop successfully!");
      setShowReceiveModal(false);
      setMcForRepair("");
      fetchRepairs();
      fetchAssignedRepairDetails();
    } catch (error) {
      console.error("Error updating repair:", error);
      alert("Failed to receive from workshop. Please try again.");
    } finally {
      setIsReceiving(false);
    }
  };

  /* ------------------------------ other actions ------------------------------ */
  const handleRepairEdit = (id) => {
    if (!canEdit) return;
    navigate(`/repairs/${id}`);
  };

  const handleDeleteRepair = async (repairId) => {
    if (!canDelete) return;
    if (!window.confirm("Are you sure you want to delete this repair?")) return;

    try {
      const response = await axios.delete(`${baseURL}/delete/repairs/${repairId}`);
      if (response.status === 200) {
        alert(response.data.message);
        setRepairs((prev) => prev.filter((r) => r.repair_id !== repairId));
      }
    } catch (error) {
      console.error("Error deleting repair:", error.message);
      alert("Failed to delete repair entry. Please try again.");
    }
  };

  const handleSavePDFToServer = async (pdfBlob, invoiceNumber) => {
    const formData = new FormData();
    formData.append("invoice", pdfBlob, `${invoiceNumber}.pdf`);
    try {
      const response = await fetch(`${baseURL}/upload-invoice`, {
        method: "POST",
        body: formData,
      });
      if (!response.ok) throw new Error("Failed to upload invoice");
    } catch (error) {
      console.error("Error uploading invoice:", error);
    }
  };

  // Generate BOTH invoices: Customer copy + Worker copy
  const handleConvert = async (repair) => {
    if (!canCreate) return;

    try {
      const result = await Swal.fire({
        title: "Are you sure?",
        text: "Do you want to convert this repair to an invoice?",
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#3085d6",
        cancelButtonColor: "#d33",
        confirmButtonText: "Yes, convert it!",
        cancelButtonText: "No, cancel",
      });
      if (!result.isConfirmed) return;

      const response = await axios.post(`${baseURL}/convert-repair`, repair);
      if (!response.data.success) return;

      Swal.fire("Converted!", "Repair has been converted to invoice.", "success");

      const invoiceResponse = await axios.get(
        `${baseURL}/get-repair-invoice/${repair.repair_no}`
      );

      if (invoiceResponse.data.success) {
        const invoice = invoiceResponse.data.invoice;
        const invoiceNumber = invoice.invoice_number;

        // 1) Customer invoice
        const customerBlob = await pdf(
          <InvoicePDFLayout repairDetails={invoice} />
        ).toBlob();
        await handleSavePDFToServer(customerBlob, invoiceNumber);
        downloadBlob(customerBlob, `${invoiceNumber}_Customer.pdf`);

        // 2) Worker invoice
        try {
          const assignedRes = await axios.get(
            `${baseURL}/assigned-repairdetails/${repair.repair_id}`
          );
          const items = Array.isArray(assignedRes.data) ? assignedRes.data : [];
          const worker = getWorker(repair.worker_id) || {};

          const workerBlob = await pdf(
            <RepairWorkerInvoice
              invoice={invoice}
              repair={repair}
              worker={worker}
              items={items}
            />
          ).toBlob();
          await handleSavePDFToServer(workerBlob, `${invoiceNumber}_Worker`);
          await wait(500); // browsers block two downloads fired in the same tick
          downloadBlob(workerBlob, `${invoiceNumber}_Worker.pdf`);
        } catch (workerErr) {
          console.error("Worker invoice error:", workerErr);
          Swal.fire(
            "Warning",
            "Customer invoice downloaded, but the worker invoice could not be generated.",
            "warning"
          );
        }
      }
      fetchRepairs();
    } catch (error) {
      console.error("Error generating invoice:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "An unexpected error occurred!",
        confirmButtonColor: "#d33",
      });
    }
  };

  const handleViewRepair = async (id) => {
    try {
      const response = await fetch(`${baseURL}/assigned-repairdetails/${id}`);
      if (!response.ok) throw new Error(`HTTP error! Status: ${response.status}`);

      const data = await response.json();
      if (!data || data.length === 0) {
        alert("No repair details found for this ID.");
        return;
      }
      setRepairDetails(data);
      setModalOpen(true);
    } catch (error) {
      console.error("Error fetching repair details:", error.message);
      alert(`Error fetching repair details: ${error.message}`);
    }
  };

  const handleEditing = (repair) => {
    setEditData(repair);
    seteditShowModal(true);
  };

  // FIX: reloads assigned rows AND repairs (totals), returns a promise
  const refreshData = async () => {
    try {
      const [assignedRes, repairsRes] = await Promise.all([
        axios.get(`${baseURL}/assigned-repairdetails`),
        axios.get(`${baseURL}/get/repairs`),
      ]);
      setAssignedRepairDetails(assignedRes.data);
      setRepairs(repairsRes.data);
    } catch (error) {
      console.error("Error refreshing data:", error);
    }
  };

  /* -------------------------------- columns -------------------------------- */
  const columns = useMemo(() => {
    const baseColumns = [
      { Header: "SNo.", Cell: ({ row }) => row.index + 1 },
      {
        Header: "Date",
        accessor: "date",
        Cell: ({ value }) => new Date(value).toLocaleDateString("en-GB"),
      },
      { Header: "Repair No", accessor: "repair_no" },
      { Header: "Customer", accessor: "account_name" },
      { Header: "Mobile", accessor: "mobile" },
      { Header: "Entry Type", accessor: "entry_type" },
      { Header: "Item Name", accessor: "item" },
      { Header: "Metal Type", accessor: "metal_type" },
      { Header: "Purity", accessor: "purity" },
      {
        Header: "Total",
        accessor: (row) => (row.total_amt ? row.total_amt : "0.00"),
      },
      { Header: "Status", accessor: "status" },
      {
        Header: "Worker",
        id: "worker_name",
        accessor: (row) =>
          getWorker(row.worker_id)?.account_name || row.worker_name || "",
      },
      {
        Header: "Worker Mobile",
        id: "worker_mobile",
        accessor: (row) =>
          getWorker(row.worker_id)?.mobile || row.worker_mobile || "",
      },
      {
        Header: "Image",
        accessor: "image",
        Cell: ({ value }) => {
          if (!value) return "No Image";
          const handleImageClick = () => {
            const w = window.open();
            w.document.write(
              `<img src="${value}" alt="Repair Image" style="width: 100%; height: auto;" />`
            );
          };
          return (
            <img
              src={value}
              alt="Repair Image"
              style={{
                width: "50px",
                height: "50px",
                objectFit: "cover",
                borderRadius: "5px",
                cursor: "pointer",
              }}
              onClick={handleImageClick}
              onError={(e) => (e.target.src = "/placeholder.png")}
            />
          );
        },
      },
    ];

    if (canEdit) {
      baseColumns.push({
        Header: "Update Status",
        accessor: "update_status",
        Cell: ({ row }) => {
          const status = row.original.status;
          return (
            <div className="d-flex align-items-center">
              <select
                className="form-select custom-select"
                onChange={(e) => {
                  handleActionChange(row.original.repair_id, e.target.value);
                  e.target.value = ""; // reset so it never shows a stale choice
                }}
                defaultValue=""
                disabled={status === "Delivered to Customer"}
              >
                <option value="" disabled>
                  Select Status
                </option>
                <option
                  value="Assign to Workshop"
                  disabled={
                    status === "Assign to Workshop" ||
                    status === "Receive from Workshop"
                  }
                >
                  Assign to Workshop
                </option>
                <option
                  value="Receive from Workshop"
                  disabled={
                    status === "Pending" || status === "Receive from Workshop"
                  }
                >
                  Receive from Workshop
                </option>
              </select>
            </div>
          );
        },
      });
    }

    if (canView || canEdit || canDelete) {
      baseColumns.push({
        Header: "ACTION",
        Cell: ({ row }) => (
          <div className="d-flex align-items-center">
            {canEdit && (
              <FaEdit
                style={{ cursor: "pointer", marginLeft: 10, color: "blue" }}
                title="Edit"
                onClick={() => handleRepairEdit(row.original.repair_id)}
              />
            )}
            {canDelete && (
              <FaTrash
                style={{ cursor: "pointer", marginLeft: 10, color: "red" }}
                title="Delete"
                onClick={() => handleDeleteRepair(row.original.repair_id)}
              />
            )}
            {canView && (
              <FaEye
                style={{ cursor: "pointer", marginLeft: 10, color: "green" }}
                title="View"
                onClick={() => handleViewRepair(row.original.repair_id)}
              />
            )}
          </div>
        ),
      });
    }

    if (canCreate) {
      baseColumns.push({
        Header: "Invoice",
        accessor: "convert",
        Cell: ({ row }) => {
          const isDelivery = row.original.status === "Receive from Workshop";
          const isConverted = row.original.invoice === "Converted";
          const isEnabled = isDelivery && !isConverted;

          return (
            <Button
              style={{
                backgroundColor: isEnabled ? "#28a745" : "#ccc",
                borderColor: isEnabled ? "#28a745" : "#ccc",
                fontSize: "0.800rem",
                padding: "0.10rem 0.5rem",
                cursor: isEnabled ? "pointer" : "not-allowed",
              }}
              disabled={!isEnabled}
              onClick={() => handleConvert(row.original)}
            >
              Generate
            </Button>
          );
        },
      });
    }

    return baseColumns;
    // repairs/workers/assignedRepairDetails are included so handlers never use stale data
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repairs, workers, assignedRepairDetails, canView, canEdit, canDelete, canCreate]);

  const RepairDetailsModal = ({ show, details, onClose }) => (
    <>
      {show && <div className="modal-backdrop fade show"></div>}
      <Modal show={show} onHide={onClose} size="xl" centered>
        <Modal.Header closeButton>
          <Modal.Title>Repair Details</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Table bordered>
            <thead>
              <tr>
                <th>Item Name</th>
                <th>Purity</th>
                <th>Quantity</th>
                <th>Weight</th>
                <th>Rate Type</th>
                <th>Rate</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {details.map((repair, index) => (
                <tr key={index}>
                  <td>{repair.item_name}</td>
                  <td>{repair.purity}</td>
                  <td>{repair.qty}</td>
                  <td>{repair.weight}</td>
                  <td>{repair.rate_type}</td>
                  <td>{repair.rate}</td>
                  <td>{repair.amount}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );

  if (permissionLoading) {
    return <div style={{ padding: 20 }}>Loading permissions…</div>;
  }

  if (!canView) {
    return (
      <div className="main-container">
        <div className="repairs-table-container text-center p-5">
          <h4>Access Denied</h4>
          <p>You do not have permission to view Repairs.</p>
        </div>
      </div>
    );
  }

  const workerSelects = (idPrefix, value, setValue, colProps) => (
    <>
      <Col {...colProps}>
        <Form.Group controlId={`worker_${idPrefix}`} className="mb-3">
          <Form.Label><strong>Worker</strong></Form.Label>
          <Form.Select value={value} onChange={(e) => setValue(e.target.value)}>
            <option value="">Select Worker</option>
            {workers.map((w) => (
              <option key={w.account_id} value={w.account_id}>
                {w.account_name}
              </option>
            ))}
          </Form.Select>
        </Form.Group>
      </Col>
      <Col {...colProps}>
        <Form.Group controlId={`worker_mobile_${idPrefix}`} className="mb-3">
          <Form.Label><strong>Worker Mobile</strong></Form.Label>
          <Form.Select value={value} onChange={(e) => setValue(e.target.value)}>
            <option value="">Select Mobile</option>
            {workers
              .filter((w) => w.mobile)
              .map((w) => (
                <option key={w.account_id} value={w.account_id}>
                  {w.mobile}
                </option>
              ))}
          </Form.Select>
        </Form.Group>
      </Col>
    </>
  );

  const roField = (id, label, value, md) => (
    <Col md={md}>
      <Form.Group controlId={id}>
        <Form.Label><strong>{label}</strong></Form.Label>
        <Form.Control type="text" value={value ?? ""} readOnly />
      </Form.Group>
    </Col>
  );

  const btnStyle = { backgroundColor: "#a36e29", borderColor: "#a36e29" };

  return (
    <div className="main-container">
      <div className="repairs-table-container">
        <Row className="mb-4">
          <Col className="d-flex justify-content-between align-items-center">
            <h3>Repairs</h3>
            {canCreate && (
              <Button
                className="create_but"
                onClick={() => navigate("/repairs")}
                style={btnStyle}
              >
                + Create
              </Button>
            )}
          </Col>
        </Row>

        <DataTable
          columns={columns}
          data={[...repairs].reverse()}
          initialSearchValue={initialSearchValue}
        />

        {/* Assign to Workshop Modal */}
        <Modal show={showModal} onHide={() => setShowModal(false)} size="xl">
          <Modal.Header closeButton>
            <Modal.Title>Assign to Workshop</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {selectedRepair && (
              <div className="mb-3">
                <Row>
                  <Col md="4"><strong>Item:</strong> {selectedRepair.item}</Col>
                  <Col md="4"><strong>Gross Weight:</strong> {selectedRepair.gross_weight}</Col>
                  <Col md="2"><strong>Pcs:</strong> {selectedRepair.pcs}</Col>
                </Row>
              </div>
            )}
            <Form>
              <Row>
                {workerSelects("assign", assignWorkerId, setAssignWorkerId, { md: 3 })}
                <Col md={3}>
                  <Form.Group controlId="item_name">
                    <Form.Label><b>Item Name</b></Form.Label>
                    <Form.Control type="text" name="item_name" value={assignedData.item_name} onChange={handleInputChange} />
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group controlId="purity">
                    <Form.Label><b>Purity</b></Form.Label>
                    <Form.Control type="text" name="purity" value={assignedData.purity} onChange={handleInputChange} />
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group controlId="qty">
                    <Form.Label><b>Quantity</b></Form.Label>
                    <Form.Control type="number" name="qty" value={assignedData.qty} onChange={handleInputChange} />
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group controlId="weight">
                    <Form.Label><b>Weight</b></Form.Label>
                    <Form.Control type="number" name="weight" value={assignedData.weight} onChange={handleInputChange} />
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group controlId="rate_type">
                    <Form.Label><b>Rate Type</b></Form.Label>
                    <Form.Select name="rate_type" value={assignedData.rate_type || ""} onChange={handleInputChange}>
                      <option value="" disabled>Select</option>
                      <option value="Rate per Qty">Rate per Qty</option>
                      <option value="Rate for Weight">Rate for Weight</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group controlId="rate">
                    <Form.Label><b>Rate</b></Form.Label>
                    <Form.Control type="number" name="rate" value={assignedData.rate} onChange={handleInputChange} />
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group controlId="amount">
                    <Form.Label><b>Amount</b></Form.Label>
                    <Form.Control type="number" name="amount" value={assignedData.amount} onChange={handleInputChange} readOnly />
                  </Form.Group>
                </Col>
              </Row>
            </Form>
            <Button
              style={btnStyle}
              onClick={isEditing ? handleUpdate : handleAddToTable}
              className="mt-3"
            >
              {isEditing ? "Update" : "Add"}
            </Button>
            <Table striped bordered hover className="mt-3">
              <thead>
                <tr>
                  <th>Item Name</th>
                  <th>Purity</th>
                  <th>Quantity</th>
                  <th>Weight</th>
                  <th>Rate Type</th>
                  <th>Rate</th>
                  <th>Amount</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {Array.isArray(tempTableData) &&
                  tempTableData
                    .filter((d) => d)
                    .map((d, index) => (
                      <tr key={index}>
                        <td>{d?.item_name || "N/A"}</td>
                        <td>{d?.purity || "N/A"}</td>
                        <td>{d?.qty || 0}</td>
                        <td>{d?.weight || 0}</td>
                        <td>{d?.rate_type || "N/A"}</td>
                        <td>{d?.rate || 0}</td>
                        <td>{d?.amount || 0}</td>
                        <td>
                          <div className="d-flex align-items-center">
                            {canEdit && (
                              <FaEdit style={{ cursor: "pointer", marginLeft: 10, color: "blue" }} title="Edit" onClick={() => handleEdit(index)} />
                            )}
                            {canDelete && (
                              <FaTrash style={{ cursor: "pointer", marginLeft: 10, color: "red" }} title="Delete" onClick={() => handleDeleteTempData(index)} />
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
              </tbody>
            </Table>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowModal(false)}>Close</Button>
            {canCreate && (
              <Button style={btnStyle} onClick={handleSubmit}>Submit</Button>
            )}
          </Modal.Footer>
        </Modal>

        {/* Receive from Workshop Modal */}
        {/* FIX: enforceFocus={false} so the Edit modal on top can take focus */}
        <Modal
          show={showReceiveModal}
          onHide={() => setShowReceiveModal(false)}
          size="xl"
          enforceFocus={false}
        >
          <Modal.Header closeButton>
            <Modal.Title>Receive from Workshop</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {selectedRepair && (
              <div className="mb-3">
                <h5 style={{ fontWeight: "bold" }}>Repair Item Details</h5>
                <Row className="mb-2">
                  {roField("category", "Category", selectedRepair.category, 2)}
                  {roField("sub_category", "Sub Category", selectedRepair.sub_category, 2)}
                  {roField("item", "Item", selectedRepair.item, 2)}
                  {roField("metal_type", "Metal Type", selectedRepair.metal_type, 2)}
                  {roField("purity_ro", "Purity", selectedRepair.purity, 2)}
                  {roField("gross_weight", "Gross Wt", selectedRepair.gross_weight, 2)}
                </Row>
                <Row className="mb-2">
                  {roField("pcs", "Pcs", selectedRepair.pcs, 1)}
                  {roField("estimated_dust", "Estimated Dust", selectedRepair.estimated_dust, 2)}
                  {roField("estimated_amt", "Estimated Amt", selectedRepair.estimated_amt, 2)}
                </Row>

                {assignedForSelected.length > 0 ? (
                  <>
                    <h5 style={{ fontWeight: "bold" }}>Assigned Details</h5>
                    <Table size="sm">
                      <thead>
                        <tr>
                          <th>Item Name</th>
                          <th>Purity</th>
                          <th>Quantity</th>
                          <th>Weight</th>
                          <th>Rate Type</th>
                          <th>Rate</th>
                          <th>Amount</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {assignedForSelected.map((repair) => (
                          <tr key={repair.id}>
                            <td>{repair.item_name}</td>
                            <td>{repair.purity}</td>
                            <td>{repair.qty}</td>
                            <td>{repair.weight}</td>
                            <td>{repair.rate_type}</td>
                            <td>{repair.rate}</td>
                            <td>{repair.amount}</td>
                            <td>
                              {canEdit && (
                                <FaEdit style={{ cursor: "pointer", marginLeft: 10, color: "blue" }} title="Edit" onClick={() => handleEditing(repair)} />
                              )}
                              {canDelete && (
                                <FaTrash style={{ cursor: "pointer", color: "red" }} title="Delete" onClick={() => handleDelete(repair.id)} />
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </>
                ) : (
                  <div>No assigned details available</div>
                )}
              </div>
            )}
            <Form>
              <Row>
                {workerSelects("receive", receiveWorkerId, setReceiveWorkerId, { md: 6 })}
              </Row>
              <Row>
                <Col md={4}>
                  <Form.Group controlId="gross_wt_after_repair">
                    <Form.Label><strong>Gross Weight after Repair</strong></Form.Label>
                    <Form.Control type="text" value={selectedRepair ? grossWtAfterRepair : ""} readOnly />
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group controlId="mc_for_repair">
                    <Form.Label><strong>MC for Repair</strong></Form.Label>
                    <Form.Control type="text" name="mc_for_repair" value={mcForRepair} onChange={handleReceiveInputChange} />
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group controlId="total_amt">
                    <Form.Label><strong>Total Amount</strong></Form.Label>
                    <Form.Control type="text" name="total_amt" value={totalAmount} readOnly />
                  </Form.Group>
                </Col>
              </Row>
            </Form>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowReceiveModal(false)}>Close</Button>
            {canEdit && (
              <Button style={btnStyle} onClick={handleReceiveSubmit} disabled={isReceiving}>
                {isReceiving ? "Submitting..." : "Submit"}
              </Button>
            )}
          </Modal.Footer>
        </Modal>

        {/* FIX: Edit modal is now a SIBLING of the Receive modal (not nested inside its body) */}
        <Modal
          show={editshowModal}
          onHide={() => seteditShowModal(false)}
          centered
          enforceFocus={false}
          style={{ zIndex: 1070 }}
          backdropClassName="edit-assigned-backdrop"
        >
          <Modal.Header closeButton>
            <Modal.Title>Edit Repair Details</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {editData && (
              <EditRepairForm
                key={editData.id}
                repairData={editData}
                baseURL={baseURL}
                onClose={() => seteditShowModal(false)}
                refreshData={refreshData}
              />
            )}
          </Modal.Body>
        </Modal>

        {isModalOpen && repairDetails && repairDetails.length > 0 && (
          <RepairDetailsModal
            show={isModalOpen}
            onClose={() => setModalOpen(false)}
            details={repairDetails}
          />
        )}
      </div>
    </div>
  );
};

export default RepairsTable;