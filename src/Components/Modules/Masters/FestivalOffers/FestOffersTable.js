import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import DataTable from "../../../Pages/InputField/TableLayout";
import { Button, Row, Col } from "react-bootstrap";
import Swal from "sweetalert2";
import { FaEdit, FaTrash } from "react-icons/fa";
import axios from "axios";
import baseURL from "../../../../Url/NodeBaseURL";
import usePermission from "../../../../Components/hooks/usePermissions";

const FestOffersTable = () => {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  // Role-based permissions for Festival Offers
  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    loading: permissionLoading,
  } = usePermission("festival_offers");

  // Fetch data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await axios.get(`${baseURL}/api/offers`);
        setData(response.data);
      } catch (error) {
        console.error("Error fetching offers:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleToggleStatus = async (offer) => {
    if (!canEdit) return; // Block toggle if update is denied
    
    try {
      const newStatus =
        offer.offer_status === "Applied" ? "Unapplied" : "Applied";

      await axios.put(`${baseURL}/api/offers/${offer.offer_id}/status`, {
        offer_status: newStatus,
      });

      setData((prevData) =>
        prevData.map((item) =>
          item.offer_id === offer.offer_id
            ? { ...item, offer_status: newStatus }
            : item
        )
      );

      Swal.fire("Success!", `Offer status changed to ${newStatus}`, "success");
    } catch (error) {
      console.error("Error updating offer status:", error);
      Swal.fire("Error!", "Failed to update offer status", "error");
    }
  };

  const handleEdit = async (id) => {
    if (!canEdit) return; // Block edit if denied
    try {
      const res = await axios.get(`${baseURL}/api/offers/${id}`);
      navigate("/festoffers", {
        state: {
          offer_id: id,
          location: res.data,
        },
      });
    } catch (err) {
      console.error("Error fetching offer by ID:", err);
      Swal.fire("Error", "Failed to fetch offer data for editing", "error");
    }
  };

  const handleDelete = async (offer) => {
    if (!canDelete) return; // Block delete if denied
    const confirm = await Swal.fire({
      title: "Are you sure?",
      text: "You want to delete this offer?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#aaa",
      confirmButtonText: "Yes, delete it!",
    });

    if (confirm.isConfirmed) {
      try {
        await axios.delete(`${baseURL}/api/offers/${offer.offer_id}`, {
          data: offer,
        });
        setData((prev) =>
          prev.filter((item) => item.offer_id !== offer.offer_id)
        );
        Swal.fire("Deleted!", "The offer has been deleted.", "success");
      } catch (error) {
        console.error("Delete error:", error);
        Swal.fire("Error!", "Failed to delete offer.", "error");
      }
    }
  };

  const handleCreate = () => navigate("/festoffers");

  const columns = useMemo(() => {
    const baseColumns = [
      {
        Header: "Sr. No.",
        Cell: ({ row }) => row.index + 1,
      },
      { Header: "Offer Name", accessor: "offer_name" },
      { Header: "Discount On Rate", accessor: "discount_on_rate" },
      { Header: "Discount % on MC", accessor: "discount_percentage" },
      { Header: "Discount % for Fixed", accessor: "discount_percent_fixed" },
      {
        Header: "Valid From",
        accessor: "valid_from",
        Cell: ({ value }) => {
          const date = new Date(value);
          const day = String(date.getDate()).padStart(2, "0");
          const month = String(date.getMonth() + 1).padStart(2, "0");
          const year = date.getFullYear();
          return `${day}-${month}-${year}`;
        },
      },
      {
        Header: "Valid To",
        accessor: "valid_to",
        Cell: ({ value }) => {
          const date = new Date(value);
          const day = String(date.getDate()).padStart(2, "0");
          const month = String(date.getMonth() + 1).padStart(2, "0");
          const year = date.getFullYear();
          return `${day}-${month}-${year}`;
        },
      },
      { Header: "Fest Offers Status", accessor: "offer_status" },
    ];

    // Actions column: show only if edit/delete (or toggle) is allowed
    if (canEdit || canDelete) {
      baseColumns.push({
        Header: "Actions",
        Cell: ({ row }) => {
          const offer = row.original;

          return (
            <div>
              {canEdit && (
                <FaEdit
                  style={{ cursor: "pointer", color: "blue", marginRight: 10 }}
                  title="Edit"
                  onClick={() => handleEdit(offer.offer_id)}
                />
              )}
              
              {canDelete && (
                <FaTrash
                  style={{ cursor: "pointer", color: "red", marginRight: 10 }}
                  title="Delete"
                  onClick={() => handleDelete(offer)}
                />
              )}

              {/* Toggle status is an update action — hidden if update denied */}
              {canEdit && (
                <Button
                  variant={offer.offer_status === "Applied" ? "danger" : "success"}
                  size="sm"
                  onClick={() => handleToggleStatus(offer)}
                  style={{ fontSize: "0.875rem", padding: "0.25rem 0.5rem" }}
                >
                  {offer.offer_status === "Applied" ? "Unapply" : "Apply"}
                </Button>
              )}
            </div>
          );
        },
      });
    }

    return baseColumns;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canEdit, canDelete]);

  // Permission gates
  if (permissionLoading) {
    return <div style={{ padding: 20 }}>Loading permissions…</div>;
  }

  if (!canView) {
    return (
      <div className="main-container">
        <div className="customers-table-container text-center p-5">
          <h4>Access Denied</h4>
          <p>You do not have permission to view Festival Offers.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="main-container">
      <div className="customers-table-container">
        <Row className="mb-3">
          <Col className="d-flex justify-content-between align-items-center">
            <h3>Fest Offers</h3>
            {canCreate && (
              <Button
                className="create_but"
                onClick={handleCreate}
                style={{ backgroundColor: "#a36e29", borderColor: "#a36e29" }}
              >
                + Create
              </Button>
            )}
          </Col>
        </Row>

        {loading ? (
          <div>Loading...</div>
        ) : (
          <DataTable columns={columns} data={[...data].reverse()} />
        )}
      </div>
    </div>
  );
};

export default FestOffersTable;