import React, { useEffect, useState, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import DataTable from "../../../Pages/InputField/TableLayout";
import { FaEye, FaTrash, FaEdit } from "react-icons/fa";
import { Button, Row, Col, Modal, Table, Form } from "react-bootstrap";
import axios from "axios";
import baseURL from "../../../../Url/NodeBaseURL";
import Swal from "sweetalert2";
import PDFLayout from "../../Transactions/OrderSection/TaxInvoiceA4";
import { pdf } from "@react-pdf/renderer";
import usePermission from "../../../../Components/hooks/usePermissions";

const OrdersTable = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [orderDetails, setOrderDetails] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [repairDetails, setRepairDetails] = useState({});

  // Role-based permissions for Orders module
  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    loading: permissionLoading,
  } = usePermission("orders");

  const { mobile } = location.state || {};
  const initialSearchValue = location.state?.mobile || "";

  useEffect(() => {
    if (mobile) {
      console.log("Selected Mobile from Dashboard:", mobile);
    }
  }, [mobile]);

  const handleAddReceipt = (invoiceData) => {
    if (!canCreate) return; // Block if no create permission
    navigate("/orderreceipts", {
      state: {
        from: "/orderstable",
        invoiceData: {
          ...invoiceData,
          mobile: invoiceData.mobile,
        },
      },
    });
  };

  const handleConvert = async (order) => {
    if (!canCreate) return; // Block invoice generation if no create permission

    const result = await Swal.fire({
      title: "Are you sure?",
      text: "Do you want to convert this sale order to an invoice?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, convert it!",
      cancelButtonText: "No, cancel",
    });

    if (result.isConfirmed) {
      try {
        const response = await axios.post(`${baseURL}/convert-order`, {
          order_number: order.order_number,
        });

        if (response.data.success) {
          Swal.fire(
            "Converted!",
            "Order has been converted to invoice.",
            "success"
          );

          const invoiceResponse = await axios.get(
            `${baseURL}/invoice/${order.order_number}`
          );
          if (invoiceResponse.data.success) {
            const invoiceData = invoiceResponse.data.data;
            const invoiceNumber = invoiceData.invoice_number;

            setRepairDetails(invoiceData);

            const pdfDoc = <PDFLayout repairDetails={invoiceData} />;
            const pdfBlob = await pdf(pdfDoc).toBlob();
            await handleSavePDFToServer(pdfBlob, invoiceNumber);

            const link = document.createElement("a");
            link.href = URL.createObjectURL(pdfBlob);
            link.download = `${invoiceNumber}.pdf`;
            link.click();

            URL.revokeObjectURL(link.href);
          }
        }
        fetchRepairs();
      } catch (error) {
        console.error("Error converting order:", error);
        Swal.fire(
          "Error",
          "Unable to convert the order. Please try again.",
          "error"
        );
      }
    } else {
      Swal.fire("Cancelled", "Order conversion has been cancelled.", "info");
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

  const handleStatusChange = async (orderNumber, newStatus) => {
    if (!canEdit) return; // Block if no edit permission
    try {
      const response = await axios.put(`${baseURL}/update-order-status`, {
        order_number: orderNumber,
        order_status: newStatus,
      });

      if (response.status === 200) {
        setData((prevData) =>
          prevData.map((item) =>
            item.order_number === orderNumber
              ? { ...item, order_status: newStatus }
              : item
          )
        );
        Swal.fire("Success", "Order status updated successfully.", "success");
      } else {
        Swal.fire("Error", "Failed to update the order status.", "error");
      }
    } catch (error) {
      console.error("Error updating order status:", error.response?.data || error.message);
      Swal.fire("Error", "An error occurred while updating the order status.", "error");
    }
  };

  const fetchRepairs = async () => {
    try {
      const response = await axios.get(`${baseURL}/get-unique-order-details`);
      const filteredData = response.data.filter(
        (item) =>
          item.transaction_status === "Orders" ||
          item.transaction_status === "ConvertedInvoice"
      );
      setData(filteredData);
    } catch (error) {
      console.error("Error fetching repair details:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRepairs();
  }, []);

  useEffect(() => {
    const fetchEmployeeCompensationAccounts = async () => {
      try {
        const response = await axios.get(
          `${baseURL}/get-employee-compensation-accounts`
        );
        if (Array.isArray(response.data)) {
          setAccounts(response.data);
        }
      } catch (error) {
        console.error("Error fetching accounts:", error);
      }
    };
    fetchEmployeeCompensationAccounts();
  }, []);

  const handleViewDetails = async (order_number) => {
    try {
      const response = await axios.get(
        `${baseURL}/get-order-details/${order_number}`
      );

      const filteredData = response.data.repeatedData.filter(
        (item) => item.transaction_status === "Orders"
      );
      const isInvoiceConverted = filteredData.some(
        (item) => item.invoice === "Converted"
      );

      setOrderDetails({
        ...response.data,
        repeatedData: filteredData,
        isInvoiceConverted,
      });
      setShowModal(true);
    } catch (error) {
      console.error("Error fetching repair details:", error);
    }
  };

  const handleWorkerAssignment = async (order_number, code, worker_name) => {
    if (!canEdit) return; // Block if no edit permission

    try {
      const selectedAccount = accounts.find(
        (account) => account.account_name === worker_name
      );
      const account_id = selectedAccount?.account_id;

      if (!account_id) {
        alert("Account ID is not found for the selected worker.");
        return;
      }

      const response = await axios.post(`${baseURL}/assign-worker`, {
        order_number,
        code,
        worker_name,
        account_id,
      });

      if (response.data.success) {
        setOrderDetails((prev) => ({
          ...prev,
          repeatedData: prev.repeatedData.map((product) => {
            if (product.code === code) {
              return {
                ...product,
                assigning: "assigned",
                account_name: worker_name,
                account_id,
              };
            }
            return product;
          }),
        }));
        alert("Worker assigned successfully!");
      }
      fetchRepairs();
      handleViewDetails(order_number);
    } catch (error) {
      console.error("Error assigning worker:", error);
      alert("Failed to assign worker. Please try again.");
    }
  };

  const handleEdit = async (
    order_number,
    mobile,
    cash_amount,
    card_amt,
    chq_amt,
    online_amt,
    advance_amt
  ) => {
    if (!canEdit) return; // Block if no edit permission

    const result = await Swal.fire({
      title: "Are you sure?",
      text: "Do you want to edit this record?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, go ahead!",
      cancelButtonText: "No, cancel",
    });

    if (result.isConfirmed) {
      try {
        const response = await axios.get(
          `${baseURL}/get-order-details/${order_number}`
        );
        const details = response.data;

        const oldItemsResponse = await axios.get(
          `${baseURL}/get/olditems/${order_number}`
        );
        const oldItemsDetails = oldItemsResponse.data;

        if (!details || !details.repeatedData) {
          Swal.fire(
            "Error",
            "No repair details found for the provided order number.",
            "error"
          );
          return;
        }

        const existingDetails =
          JSON.parse(localStorage.getItem("orderDetails")) || [];
        const existingOldItems =
          JSON.parse(localStorage.getItem("oldTableData")) || [];
        const today = new Date().toISOString().split("T")[0];

        const formattedDetails = details.repeatedData.map((item) => ({
          ...item,
          date: today,
          order_number,
        }));

        const formattedOldItems = oldItemsDetails.map((item) => ({
          ...item,
          date: today,
          order_number,
        }));

        const updatedDetails = [...existingDetails, ...formattedDetails];
        const updatedOldItems = [...existingOldItems, ...formattedOldItems];

        localStorage.setItem("orderDetails", JSON.stringify(updatedDetails));
        localStorage.setItem("oldTableData", JSON.stringify(updatedOldItems));

        navigate("/orders", {
          state: {
            order_number,
            mobile,
            cash_amount,
            card_amt,
            chq_amt,
            online_amt,
            orderDetails: details,
            advance_amt,
          },
        });
      } catch (error) {
        console.error("Error fetching repair details:", error);
        Swal.fire(
          "Error",
          "Unable to fetch repair details. Please try again.",
          "error"
        );
      }
    } else {
      Swal.fire("Cancelled", "Edit operation was cancelled.", "info");
    }
  };

  const handleDelete = async (orderNumber, skipConfirmation = false, skipMessage = false) => {
    if (!canDelete) return; // Block if no delete permission

    if (skipConfirmation) {
      try {
        const response = await axios.delete(
          `${baseURL}/order-details/${orderNumber}`,
          { params: { skipMessage: skipMessage ? "true" : "false" } }
        );

        if (response.status === 200 || response.status === 204) {
          if (!skipMessage) {
            Swal.fire("Deleted!", response.data.message, "success");
          }
          setData((prevData) =>
            prevData.filter((item) => item.order_number !== orderNumber)
          );
        }
      } catch (error) {
        console.error("Error deleting repair details:", error);
        Swal.fire(
          "Error!",
          "Failed to delete repair details. Please try again.",
          "error"
        );
      }
    } else {
      Swal.fire({
        title: "Are you sure?",
        text: `Do you really want to delete order ${orderNumber}?`,
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#d33",
        cancelButtonColor: "#3085d6",
        confirmButtonText: "Yes, delete it!",
      }).then(async (result) => {
        if (result.isConfirmed) {
          try {
            const response = await axios.delete(
              `${baseURL}/order-details/${orderNumber}`
            );
            if (response.status === 200) {
              Swal.fire("Deleted!", response.data.message, "success");
              setData((prevData) =>
                prevData.filter((item) => item.order_number !== orderNumber)
              );
            }
          } catch (error) {
            console.error("Error deleting repair details:", error);
            Swal.fire(
              "Error!",
              "Failed to delete repair details. Please try again.",
              "error"
            );
          }
        }
      });
    }
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setOrderDetails(null);
  };

  const formatDate = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    return `${String(date.getDate()).padStart(2, "0")}-${String(
      date.getMonth() + 1
    ).padStart(2, "0")}-${date.getFullYear()}`;
  };

  const columns = useMemo(() => {
    const baseColumns = [
      {
        Header: "SI",
        Cell: ({ row }) => row.index + 1,
      },
      {
        Header: "Date",
        accessor: "date",
        Cell: ({ value }) => formatDate(value),
      },
      { Header: "Mobile", accessor: "mobile" },
      { Header: "Account", accessor: "account_name" },
      { Header: "Order No.", accessor: "order_number" },
      { Header: "Invoice No.", accessor: "invoice_number" },
      {
        Header: "Total Amt",
        accessor: "net_amount",
        Cell: ({ value }) => value || 0,
      },
      {
        Header: "Old Amt",
        accessor: "old_exchange_amt",
        Cell: ({ value }) => value || 0,
      },
      {
        Header: "Scheme Amt",
        accessor: "scheme_amt",
        Cell: ({ value }) => value || 0,
      },
      {
        Header: "SaleReturn Amt",
        accessor: "sale_return_amt",
        Cell: ({ value }) => value || 0,
      },
      {
        Header: "Advance Amt",
        accessor: "advance_amt",
        Cell: ({ value }) => value || 0,
      },
      {
        Header: "Net Amt",
        accessor: "net_bill_amount",
        Cell: ({ value }) => value || 0,
      },
      {
        Header: "Paid Amt",
        accessor: "paid_amt",
        Cell: ({ row }) => {
          const paid_amt = Number(row.original.paid_amt) || 0;
          const receipts_amt = Number(row.original.receipts_amt) || 0;
          return (paid_amt + receipts_amt).toFixed(2);
        },
      },
      {
        Header: "Bal Amt",
        accessor: "bal_amt",
        Cell: ({ row }) => {
          const bal_amt = Number(row.original.bal_amt) || 0;
          const bal_after_receipts = Number(row.original.bal_after_receipts) || 0;
          const receipts_amt = Number(row.original.receipts_amt) || 0;
          let finalBalance;
          if (bal_amt === receipts_amt) {
            finalBalance = bal_after_receipts || 0;
          } else {
            finalBalance = bal_after_receipts ? bal_after_receipts : bal_amt || 0;
          }
          return finalBalance.toFixed(2);
        },
      },
    ];

    // Add Receipts column only if canCreate
    if (canCreate) {
      baseColumns.push({
        Header: "Receipts",
        accessor: "receipts",
        Cell: ({ row }) => {
          const { net_bill_amount, paid_amt, receipts_amt, invoice } = row.original;
          const totalPaid = Number(paid_amt) + Number(receipts_amt);
          const netBill = Number(net_bill_amount);
          const isDisabled = netBill === totalPaid || invoice;

          return (
            <Button
              style={{
                backgroundColor: "#28a745",
                borderColor: "#28a745",
                fontSize: "0.800rem",
                padding: "0.10rem 0.5rem",
              }}
              onClick={() => handleAddReceipt(row.original)}
              disabled={isDisabled}
            >
              Add Receipt
            </Button>
          );
        },
      });
    }

    // Add Actions column if any action is allowed
    if (canView || canEdit || canDelete) {
      baseColumns.push({
        Header: "Actions",
        accessor: "actions",
        Cell: ({ row }) => {
          const isEditDisabled = row.original.invoice === "Converted";

          return (
            <div>
              {canView && (
                <FaEye
                  style={{ cursor: "pointer", marginLeft: 10, color: "green" }}
                  title="View"
                  onClick={() => handleViewDetails(row.original.order_number)}
                />
              )}
              {canEdit && (
                <FaEdit
                  style={{
                    cursor: isEditDisabled ? "not-allowed" : "pointer",
                    marginLeft: 10,
                    color: isEditDisabled ? "gray" : "blue",
                  }}
                  title="Edit"
                  onClick={() => {
                    if (!isEditDisabled) {
                      handleEdit(
                        row.original.order_number,
                        row.original.mobile,
                        row.original.cash_amount,
                        row.original.card_amt,
                        row.original.chq_amt,
                        row.original.online_amt,
                        row.original.advance_amt
                      );
                    }
                  }}
                />
              )}
              {canDelete && (
                <FaTrash
                  style={{ cursor: "pointer", marginLeft: 10, color: "red" }}
                  title="Delete"
                  onClick={() => handleDelete(row.original.order_number)}
                />
              )}
            </div>
          );
        },
      });
    }

    // Add Invoice Generation column only if canCreate
    if (canCreate) {
      baseColumns.push({
        Header: "Invoice",
        accessor: "convert",
        Cell: ({ row }) => {
          const isDisabled = row.original.invoice;
          return (
            <Button
              style={{
                backgroundColor: isDisabled ? "#ccc" : "#28a745",
                borderColor: isDisabled ? "#ccc" : "#28a745",
                fontSize: "0.800rem",
                padding: "0.10rem 0.5rem",
                cursor: isDisabled ? "not-allowed" : "pointer",
              }}
              onClick={() => handleConvert(row.original)}
              disabled={isDisabled}
            >
              Generate
            </Button>
          );
        },
      });
    }

    return baseColumns;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canView, canCreate, canEdit, canDelete]);

  // Permission gates
  if (permissionLoading) {
    return <div style={{ padding: 20 }}>Loading permissions…</div>;
  }

  if (!canView) {
    return (
      <div className="main-container">
        <div className="payments-table-container text-center p-5">
          <h4>Access Denied</h4>
          <p>You do not have permission to view Orders.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="main-container">
      <div className="payments-table-container">
        <Row className="mb-3">
          <Col className="d-flex justify-content-between align-items-center">
            <h3>Orders</h3>

            {canCreate && (
              <Button
                className="create_but"
                onClick={() => navigate("/orders")}
                style={{ backgroundColor: "#a36e29", borderColor: "#a36e29" }}
              >
                + Create
              </Button>
            )}
          </Col>
        </Row>

        {loading ? (
          <p>Loading...</p>
        ) : (
          <DataTable
            columns={columns}
            data={[...data].reverse()}
            initialSearchValue={initialSearchValue}
          />
        )}
      </div>

      {/* Modal to display order details */}
      <Modal
        show={showModal}
        onHide={handleCloseModal}
        size="xl"
        className="m-auto"
      >
        <Modal.Header closeButton>
          <Modal.Title>Orders Details</Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ fontSize: "13px" }}>
          {orderDetails && (
            <>
              <h5>Customer Info</h5>
              <Table bordered>
                <tbody>
                  <tr>
                    <td>Mobile</td>
                    <td>{orderDetails.uniqueData.mobile}</td>
                  </tr>
                  <tr>
                    <td>Account Name</td>
                    <td>{orderDetails.uniqueData.account_name}</td>
                  </tr>
                  <tr>
                    <td>Email</td>
                    <td>{orderDetails.uniqueData.email}</td>
                  </tr>
                  <tr>
                    <td>Address</td>
                    <td>{orderDetails.uniqueData.address1}</td>
                  </tr>
                  <tr>
                    <td>Invoice Number</td>
                    <td>{orderDetails.uniqueData.order_number}</td>
                  </tr>
                  <tr>
                    <td>Total Amount</td>
                    <td>{orderDetails.uniqueData.net_amount}</td>
                  </tr>
                </tbody>
              </Table>

              <h5>Products</h5>
              <div className="table-responsive">
                <Table bordered>
                  <thead style={{ whiteSpace: "nowrap", fontSize: "13px" }}>
                    <tr>
                      <th>Bar Code</th>
                      <th>Product Name</th>
                      <th>Metal Type</th>
                      <th>Purity</th>
                      <th>Gross Wt</th>
                      <th>Stone Wt</th>
                      <th>W.Wt</th>
                      <th>Total Wt</th>
                      <th>Size</th>
                      <th>MC</th>
                      <th>Rate</th>
                      <th>Tax Amt</th>
                      <th>Total Price</th>
                      <th>Assigning</th>
                      <th>Worker Name</th>
                    </tr>
                  </thead>
                  <tbody style={{ whiteSpace: "nowrap", fontSize: "13px" }}>
                    {orderDetails.repeatedData.map((product, index) => (
                      <tr key={index}>
                        <td>{product.code}</td>
                        <td>{product.product_name}</td>
                        <td>{product.metal_type}</td>
                        <td>{product.purity}</td>
                        <td>{product.gross_weight}</td>
                        <td>{product.stone_weight}</td>
                        <td>{product.wastage_weight}</td>
                        <td>{product.total_weight_av}</td>
                        <td>{product.size}</td>
                        <td>{product.making_charges}</td>
                        <td>{product.rate}</td>
                        <td>{product.tax_amt}</td>
                        <td>{product.total_price}</td>
                        <td>
                          {product.assigning === "pending" ? (
                            canEdit ? (
                              <Form.Select
                                onChange={(e) =>
                                  handleWorkerAssignment(
                                    orderDetails.uniqueData.order_number,
                                    product.code,
                                    e.target.value
                                  )
                                }
                                style={{ fontSize: "13px", width: "120px" }}
                              >
                                <option value="">Select Worker</option>
                                {Array.isArray(accounts) &&
                                  accounts.map((account, idx) => (
                                    <option
                                      key={idx}
                                      value={account.account_name}
                                    >
                                      {account.account_name}
                                    </option>
                                  ))}
                              </Form.Select>
                            ) : (
                              <span>Pending (No Permission)</span>
                            )
                          ) : (
                            <span>{product.account_name} (Assigned)</span>
                          )}
                        </td>
                        <td>{product.worker_name || "not Assigned"}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={handleCloseModal}>
            Close
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
};

export default OrdersTable;