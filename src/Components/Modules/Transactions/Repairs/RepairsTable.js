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
import usePermission from "../../../../Components/hooks/usePermissions";

// NEW: account group used to list workers (same filter as the Workers table).
// To list ALL accounts in the dropdown, remove the .filter() in fetchWorkers.
const WORKER_GROUP = "Employee Compensation";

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
  const [assignedData, setAssignedData] = useState({
    item_name: "",
    purity: "",
    qty: "",
    weight: "",
    rate_type: "",
    rate: "",
    amount: "",
  });
  const [tempTableData, setTempTableData] = useState([]);
  const [mcForRepair, setMcForRepair] = useState("");
  const [totalAmount, setTotalAmount] = useState(0);
  const [receivedData, setReceivedData] = useState({
    gross_wt_after_repair: "",
    total_amt: "",
  });
  const [isEditing, setIsEditing] = useState(false);
  const [editIndex, setEditIndex] = useState(null);
  const [isModalOpen, setModalOpen] = useState(false);
  const [repairDetails, setRepairDetails] = useState(null);
  const [repairInvoiceDetails, setRepairInvoiceDetails] = useState({});

  // NEW: workers list + selected worker for each modal
  const [workers, setWorkers] = useState([]);
  const [assignWorkerId, setAssignWorkerId] = useState("");
  const [receiveWorkerId, setReceiveWorkerId] = useState("");

  // Role-based permissions for Repairs module
  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    loading: permissionLoading,
  } = usePermission("repairs");

  useEffect(() => {
    if (mobile) {
      console.log("Selected Mobile from Dashboard:", mobile);
    }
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
      console.error("Error fetching repairs:", error);
    }
  };

  // NEW: fetch workers from account-details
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
    fetchWorkers(); // NEW
  }, []);

  // NEW: look up a worker by account_id (used for name <-> mobile sync and the table)
  const getWorker = (id) =>
    workers.find((w) => String(w.account_id) === String(id));

  const handleActionChange = async (repairId, action) => {
    if (!canEdit) return; // Block status update if no edit permission

    if (action === "Assign to Workshop") {
      const repair = repairs.find((repair) => repair.repair_id === repairId);
      setSelectedRepair(repair);
      setAssignWorkerId(repair?.worker_id || ""); // NEW
      setShowModal(true);
    } else if (action === "Receive from Workshop") {
      const repair = repairs.find((repair) => repair.repair_id === repairId);
      setSelectedRepair(repair);
      setReceiveWorkerId(repair?.worker_id || ""); // NEW: pre-filled from Assign step
      setShowReceiveModal(true);
    } else if (action === "Delivered to Customer") {
      try {
        await updateRepairStatus(repairId, "Delivered to Customer");
        const repair = repairs.find((repair) => repair.repair_id === repairId);
        if (!repair) {
          console.error("Repair data not found!");
          return;
        }

        const repairDetails = Array.isArray(repair.repairDetails)
          ? repair.repairDetails
          : repair.repairDetails
          ? [repair.repairDetails]
          : [];

        const pdfDoc = <PDFLayout formData={repair} />;
        const blob = await pdf(pdfDoc).toBlob();
        const url = URL.createObjectURL(blob);

        const a = document.createElement("a");
        a.href = url;
        a.download = `Repair_${repair.repair_no}_Delivery.pdf`;
        document.body.appendChild(a);
        a.click();

        setTimeout(() => {
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }, 100);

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

      if (!response.ok) {
        console.error("Failed to update repair status");
      }
    } catch (error) {
      console.error("Error updating repair status:", error);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    const newData = { ...assignedData, [name]: value };

    if (
      name === "qty" ||
      name === "weight" ||
      name === "rate_type" ||
      name === "rate"
    ) {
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

  const handleAddToTable = () => {
    const updatedData = [...tempTableData, assignedData];
    setTempTableData(updatedData);
    setAssignedData({
      item_name: "",
      purity: "",
      qty: "",
      weight: "",
      rate_type: "",
      rate: "",
      amount: "",
    });
    localStorage.setItem("tempTableData", JSON.stringify(updatedData));
  };

  const handleEdit = (index) => {
    const selectedData = tempTableData[index];
    setAssignedData(selectedData);
    setIsEditing(true);
    setEditIndex(index);
  };

  const handleUpdate = () => {
    const updatedData = [...tempTableData];
    updatedData[editIndex] = assignedData;
    setTempTableData(updatedData);
    setAssignedData({
      item_name: "",
      purity: "",
      qty: "",
      weight: "",
      rate_type: "",
      rate: "",
      amount: "",
    });
    setIsEditing(false);
    setEditIndex(null);
    localStorage.setItem("tempTableData", JSON.stringify(updatedData));
  };

  const handleDeleteTempData = (index) => {
    const updatedData = tempTableData.filter((_, i) => i !== index);
    setTempTableData(updatedData);
    localStorage.setItem("tempTableData", JSON.stringify(updatedData));
  };

  useEffect(() => {
    const storedData = localStorage.getItem("tempTableData");
    if (storedData) {
      setTempTableData(JSON.parse(storedData));
    }
  }, []);

  const handleSubmit = async () => {
    // NEW: worker is required
    if (!assignWorkerId) {
      alert("Please select a worker.");
      return;
    }
    try {
      const requestData = tempTableData.map((data) => ({
        ...data,
        repair_id: selectedRepair.repair_id,
        worker_id: Number(assignWorkerId), // NEW: account_id of the worker
        worker_mobile: getWorker(assignWorkerId)?.mobile || null, // NEW
      }));
      await axios.post(`${baseURL}/assign/repairdetails`, requestData);
      alert("Repair Details assigned successfully!");
      setTempTableData([]);
      setAssignWorkerId(""); // NEW
      localStorage.removeItem("tempTableData");
      setShowModal(false);
      fetchRepairs();
      fetchAssignedRepairDetails();
    } catch (error) {
      console.error("Error submitting data:", error);
    }
  };

  const handleDelete = (id) => {
    if (!canDelete) return; // Block if no delete permission
    const confirmDelete = window.confirm(
      `Are you sure you want to delete this item?`
    );
    if (confirmDelete) {
      deleteRepairRecord(id);
    }
  };

  const deleteRepairRecord = (id) => {
    axios
      .delete(`${baseURL}/assigned-repairdetails/${id}`)
      .then(() => {
        setAssignedRepairDetails((prevDetails) =>
          prevDetails.filter((repair) => repair.id !== id)
        );
        fetchRepairs();
        fetchAssignedRepairDetails();
      })
      .catch((error) => {
        console.error("Error deleting repair:", error);
      });
  };

  useEffect(() => {
    if (selectedRepair) {
      const fetchedTotal = assignedRepairDetails
        .filter((repair) => repair.repair_id === selectedRepair.repair_id)
        .reduce((total, repair) => total + Number(repair.amount || 0), 0);

      setTotalAmount(fetchedTotal + Number(mcForRepair || 0));
    }
  }, [mcForRepair, selectedRepair, assignedRepairDetails]);

  const handleReceiveInputChange = (e) => {
    const { name, value } = e.target;
    if (name === "mc_for_repair") {
      setMcForRepair(value);
    }
    setReceivedData((prevData) => ({ ...prevData, [name]: value }));
  };

  const handleReceiveSubmit = () => {
    if (!selectedRepair) return;

    // NEW: worker is required
    if (!receiveWorkerId) {
      alert("Please select a worker.");
      return;
    }

    const grossWtAfterRepair =
      Number(selectedRepair.gross_weight || 0) -
      Number(selectedRepair.estimated_dust || 0) +
      assignedRepairDetails
        .filter((repair) => repair.repair_id === selectedRepair.repair_id)
        .reduce((total, repair) => total + Number(repair.weight || 0), 0);

    const totalAmt =
      assignedRepairDetails
        .filter((repair) => repair.repair_id === selectedRepair.repair_id)
        .reduce((total, repair) => total + Number(repair.amount || 0), 0) +
      Number(mcForRepair || 0);

    const payload = {
      repair_id: selectedRepair.repair_id,
      gross_wt_after_repair: grossWtAfterRepair,
      mc_for_repair: Number(mcForRepair || 0),
      total_amt: totalAmt,
      worker_id: Number(receiveWorkerId), // NEW: account_id of the worker
      worker_mobile: getWorker(receiveWorkerId)?.mobile || null, // NEW
    };

    axios
      .put(`${baseURL}/repairs/${selectedRepair.repair_id}`, payload)
      .then(() => {
        alert("Received from Workshop successfully!");
        setShowReceiveModal(false);
        fetchRepairs();
        fetchAssignedRepairDetails();
      })
      .catch((error) => {
        console.error("Error updating repair:", error);
      });
  };

  const handleRepairEdit = (id) => {
    if (!canEdit) return; // Block if no edit permission
    navigate(`/repairs/${id}`);
  };

  const handleDeleteRepair = async (repairId) => {
    if (!canDelete) return; // Block if no delete permission
    const isConfirmed = window.confirm(
      "Are you sure you want to delete this repair?"
    );
    if (!isConfirmed) return;

    try {
      const response = await axios.delete(`${baseURL}/delete/repairs/${repairId}`);
      if (response.status === 200) {
        alert(response.data.message);
        setRepairs((prevRepairs) =>
          prevRepairs.filter((repair) => repair.repair_id !== repairId)
        );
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

  const handleConvert = async (repair) => {
    if (!canCreate) return; // Block if no create permission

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

      if (result.isConfirmed) {
        const response = await axios.post(`${baseURL}/convert-repair`, repair);

        if (response.data.success) {
          Swal.fire("Converted!", "Repair has been converted to invoice.", "success");
          const invoiceResponse = await axios.get(
            `${baseURL}/get-repair-invoice/${repair.repair_no}`
          );
          if (invoiceResponse.data.success) {
            const invoice = invoiceResponse.data.invoice;
            const invoiceNumber = invoice.invoice_number;

            setRepairInvoiceDetails(invoice);
            const pdfDoc = <InvoicePDFLayout repairDetails={invoice} />;
            const pdfBlob = await pdf(pdfDoc).toBlob();
            await handleSavePDFToServer(pdfBlob, invoiceNumber);
            const link = document.createElement("a");
            link.href = URL.createObjectURL(pdfBlob);
            link.download = `${invoiceNumber}.pdf`;
            link.click();
            URL.revokeObjectURL(link.href);
          }
          fetchRepairs();
        }
      }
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

  const refreshData = async () => {
    try {
      const response = await axios.get(`${baseURL}/assigned-repairdetails`);
      if (response.status === 200) {
        setAssignedRepairDetails(response.data);
      }
    } catch (error) {
      console.error("Error fetching repair details:", error);
    }
  };

  useEffect(() => {
    refreshData();
  }, []);

  const columns = useMemo(() => {
    const baseColumns = [
      {
        Header: "SNo.",
        Cell: ({ row }) => row.index + 1,
      },
      {
        Header: "Date",
        accessor: "date",
        Cell: ({ value }) => {
          const date = new Date(value);
          return date.toLocaleDateString("en-GB");
        },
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
      // NEW: worker name + mobile (looked up from the workers list by worker_id,
      // falls back to worker_name / worker_mobile if the API sends them)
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
            const newWindow = window.open();
            newWindow.document.write(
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

    // Add Update Status dropdown only if canEdit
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
                onChange={(e) =>
                  handleActionChange(row.original.repair_id, e.target.value)
                }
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

    // Add Actions column only if any action is allowed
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

    // Add Invoice generation column only if canCreate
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repairs, workers, canView, canEdit, canDelete, canCreate]);

  const RepairDetailsModal = ({ show, details, onClose }) => {
    return (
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
  };

  // Permission gates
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
                style={{ backgroundColor: "#a36e29", borderColor: "#a36e29" }}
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
                  <Col md="4">
                    <strong>Item:</strong> {selectedRepair.item}
                  </Col>
                  <Col md="4">
                    <strong>Gross Weight:</strong> {selectedRepair.gross_weight}
                  </Col>
                  <Col md="2">
                    <strong>Pcs:</strong> {selectedRepair.pcs}
                  </Col>
                </Row>
              </div>
            )}
            <Form>
              <Row>
                {/* NEW: Worker dropdown (account_name shown, account_id stored) */}
                <Col md={3}>
                  <Form.Group controlId="worker_assign">
                    <Form.Label><b>Worker</b></Form.Label>
                    <Form.Select
                      value={assignWorkerId}
                      onChange={(e) => setAssignWorkerId(e.target.value)}
                    >
                      <option value="">Select Worker</option>
                      {workers.map((w) => (
                        <option key={w.account_id} value={w.account_id}>
                          {w.account_name}
                        </option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
                {/* NEW: Mobile dropdown, synced with the Worker dropdown (same account_id) */}
                <Col md={3}>
                  <Form.Group controlId="worker_mobile_assign">
                    <Form.Label><b>Worker Mobile</b></Form.Label>
                    <Form.Select
                      value={assignWorkerId}
                      onChange={(e) => setAssignWorkerId(e.target.value)}
                    >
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
                <Col md={3}>
                  <Form.Group controlId="item_name">
                    <Form.Label><b>Item Name</b></Form.Label>
                    <Form.Control
                      type="text"
                      name="item_name"
                      value={assignedData.item_name}
                      onChange={handleInputChange}
                    />
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group controlId="purity">
                    <Form.Label><b>Purity</b></Form.Label>
                    <Form.Control
                      type="text"
                      name="purity"
                      value={assignedData.purity}
                      onChange={handleInputChange}
                    />
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group controlId="qty">
                    <Form.Label><b>Quantity</b></Form.Label>
                    <Form.Control
                      type="number"
                      name="qty"
                      value={assignedData.qty}
                      onChange={handleInputChange}
                    />
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group controlId="weight">
                    <Form.Label><b>Weight</b></Form.Label>
                    <Form.Control
                      type="number"
                      name="weight"
                      value={assignedData.weight}
                      onChange={handleInputChange}
                    />
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group controlId="rate_type">
                    <Form.Label><b>Rate Type</b></Form.Label>
                    <Form.Select
                      name="rate_type"
                      value={assignedData.rate_type || ""}
                      onChange={handleInputChange}
                    >
                      <option value="" disabled>Select</option>
                      <option value="Rate per Qty">Rate per Qty</option>
                      <option value="Rate for Weight">Rate for Weight</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group controlId="rate">
                    <Form.Label><b>Rate</b></Form.Label>
                    <Form.Control
                      type="number"
                      name="rate"
                      value={assignedData.rate}
                      onChange={handleInputChange}
                    />
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group controlId="amount">
                    <Form.Label><b>Amount</b></Form.Label>
                    <Form.Control
                      type="number"
                      name="amount"
                      value={assignedData.amount}
                      onChange={handleInputChange}
                      readOnly
                    />
                  </Form.Group>
                </Col>
              </Row>
            </Form>
            <Button
              style={{ backgroundColor: "#a36e29", borderColor: "#a36e29" }}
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
                    .filter((data) => data)
                    .map((data, index) => (
                      <tr key={index}>
                        <td>{data?.item_name || "N/A"}</td>
                        <td>{data?.purity || "N/A"}</td>
                        <td>{data?.qty || 0}</td>
                        <td>{data?.weight || 0}</td>
                        <td>{data?.rate_type || "N/A"}</td>
                        <td>{data?.rate || 0}</td>
                        <td>{data?.amount || 0}</td>
                        <td>
                          <div className="d-flex align-items-center">
                            {canEdit && (
                              <FaEdit
                                style={{ cursor: "pointer", marginLeft: 10, color: "blue" }}
                                title="Edit"
                                onClick={() => handleEdit(index)}
                              />
                            )}
                            {canDelete && (
                              <FaTrash
                                style={{ cursor: "pointer", marginLeft: 10, color: "red" }}
                                title="Delete"
                                onClick={() => handleDeleteTempData(index)}
                              />
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
              </tbody>
            </Table>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowModal(false)}>
              Close
            </Button>
            {canCreate && (
              <Button
                style={{ backgroundColor: "#a36e29", borderColor: "#a36e29" }}
                onClick={handleSubmit}
              >
                Submit
              </Button>
            )}
          </Modal.Footer>
        </Modal>

        {/* Receive from Workshop Modal */}
        <Modal
          show={showReceiveModal}
          onHide={() => setShowReceiveModal(false)}
          size="xl"
        >
          <Modal.Header closeButton>
            <Modal.Title>Receive from Workshop</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {selectedRepair && (
              <div className="mb-3">
                <h5 style={{ fontWeight: "bold" }}>Repair Item Details</h5>
                <Row className="mb-2">
                  <Col md="2">
                    <Form.Group controlId="category">
                      <Form.Label><strong>Category</strong></Form.Label>
                      <Form.Control type="text" value={selectedRepair.category} readOnly />
                    </Form.Group>
                  </Col>
                  <Col md="2">
                    <Form.Group controlId="sub_category">
                      <Form.Label><strong>Sub Category</strong></Form.Label>
                      <Form.Control type="text" value={selectedRepair.sub_category} readOnly />
                    </Form.Group>
                  </Col>
                  <Col md="2">
                    <Form.Group controlId="item">
                      <Form.Label><strong>Item</strong></Form.Label>
                      <Form.Control type="text" value={selectedRepair.item} readOnly />
                    </Form.Group>
                  </Col>
                  <Col md="2">
                    <Form.Group controlId="metal_type">
                      <Form.Label><strong>Metal Type</strong></Form.Label>
                      <Form.Control type="text" value={selectedRepair.metal_type} readOnly />
                    </Form.Group>
                  </Col>
                  <Col md="2">
                    <Form.Group controlId="purity">
                      <Form.Label><strong>Purity</strong></Form.Label>
                      <Form.Control type="text" value={selectedRepair.purity} readOnly />
                    </Form.Group>
                  </Col>
                  <Col md="2">
                    <Form.Group controlId="gross_weight">
                      <Form.Label><strong>Gross Wt</strong></Form.Label>
                      <Form.Control type="text" value={selectedRepair.gross_weight} readOnly />
                    </Form.Group>
                  </Col>
                </Row>
                <Row className="mb-2">
                  <Col md="1">
                    <Form.Group controlId="pcs">
                      <Form.Label><strong>Pcs</strong></Form.Label>
                      <Form.Control type="text" value={selectedRepair.pcs} readOnly />
                    </Form.Group>
                  </Col>
                  <Col md="2">
                    <Form.Group controlId="estimated_dust">
                      <Form.Label><strong>Estimated Dust</strong></Form.Label>
                      <Form.Control type="text" value={selectedRepair.estimated_dust} readOnly />
                    </Form.Group>
                  </Col>
                  <Col md="2">
                    <Form.Group controlId="estimated_amt">
                      <Form.Label><strong>Estimated Amt</strong></Form.Label>
                      <Form.Control type="text" value={selectedRepair.estimated_amt} readOnly />
                    </Form.Group>
                  </Col>
                </Row>

                {assignedRepairDetails.filter((r) => r.repair_id === selectedRepair.repair_id).length > 0 ? (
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
                        {assignedRepairDetails
                          .filter((r) => r.repair_id === selectedRepair.repair_id)
                          .map((repair, index) => (
                            <tr key={index}>
                              <td>{repair.item_name}</td>
                              <td>{repair.purity}</td>
                              <td>{repair.qty}</td>
                              <td>{repair.weight}</td>
                              <td>{repair.rate_type}</td>
                              <td>{repair.rate}</td>
                              <td>{repair.amount}</td>
                              <td>
                                {canEdit && (
                                  <FaEdit
                                    style={{ cursor: "pointer", marginLeft: 10, color: "blue" }}
                                    title="Edit"
                                    onClick={() => handleEditing(repair)}
                                  />
                                )}
                                {canDelete && (
                                  <FaTrash
                                    style={{ cursor: "pointer", color: "red" }}
                                    title="Delete"
                                    onClick={() => handleDelete(repair.id)}
                                  />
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

                <Modal show={editshowModal} onHide={() => seteditShowModal(false)} centered>
                  <Modal.Header closeButton>
                    <Modal.Title>Edit Repair Details</Modal.Title>
                  </Modal.Header>
                  <Modal.Body>
                    {editData && (
                      <EditRepairForm
                        repairData={editData}
                        baseURL={baseURL}
                        onClose={() => seteditShowModal(false)}
                        refreshData={refreshData}
                      />
                    )}
                  </Modal.Body>
                </Modal>
              </div>
            )}
            <Form>
              <Row>
                {/* NEW: Worker + Mobile dropdowns, synced (same account_id) */}
                <Col md={6}>
                  <Form.Group controlId="worker_receive" className="mb-3">
                    <Form.Label><strong>Worker</strong></Form.Label>
                    <Form.Select
                      value={receiveWorkerId}
                      onChange={(e) => setReceiveWorkerId(e.target.value)}
                    >
                      <option value="">Select Worker</option>
                      {workers.map((w) => (
                        <option key={w.account_id} value={w.account_id}>
                          {w.account_name}
                        </option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group controlId="worker_mobile_receive" className="mb-3">
                    <Form.Label><strong>Worker Mobile</strong></Form.Label>
                    <Form.Select
                      value={receiveWorkerId}
                      onChange={(e) => setReceiveWorkerId(e.target.value)}
                    >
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
              </Row>
              <Row>
                <Col md={4}>
                  <Form.Group controlId="gross_wt_after_repair">
                    <Form.Label><strong>Gross Weight after Repair</strong></Form.Label>
                    <Form.Control
                      type="text"
                      name="gross_wt_after_repair"
                      value={
                        selectedRepair
                          ? Number(selectedRepair.gross_weight || 0) -
                            Number(selectedRepair.estimated_dust || 0) +
                            assignedRepairDetails
                              .filter((repair) => repair.repair_id === selectedRepair.repair_id)
                              .reduce((total, repair) => total + Number(repair.weight || 0), 0)
                          : ""
                      }
                      readOnly
                    />
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group controlId="mc_for_repair">
                    <Form.Label><strong>MC for Repair</strong></Form.Label>
                    <Form.Control
                      type="text"
                      name="mc_for_repair"
                      value={mcForRepair}
                      onChange={handleReceiveInputChange}
                    />
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group controlId="total_amt">
                    <Form.Label><strong>Total Amount</strong></Form.Label>
                    <Form.Control
                      type="text"
                      name="total_amt"
                      value={totalAmount}
                      readOnly
                    />
                  </Form.Group>
                </Col>
              </Row>
            </Form>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowReceiveModal(false)}>
              Close
            </Button>
            {canEdit && (
              <Button
                style={{ backgroundColor: "#a36e29", borderColor: "#a36e29" }}
                onClick={handleReceiveSubmit}
              >
                Submit
              </Button>
            )}
          </Modal.Footer>
        </Modal>

        {isModalOpen && repairDetails.length > 0 && (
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