import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import DataTable from "../../../Pages/InputField/TableLayout";
import { FaEdit, FaTrash } from "react-icons/fa";
import { Button, Row, Col } from "react-bootstrap";
import baseURL from "../../../../Url/NodeBaseURL";
import Swal from "sweetalert2";
import usePermission from "../../../../Components/hooks/usePermissions";

const UserMasterTable = () => {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    loading: permissionLoading,
  } = usePermission("user_master");

  const handleEdit = (id) => navigate(`/usermaster/${id}`);
  const handleCreate = () => navigate("/usermaster");

  const handleDelete = async (id) => {
    const confirmDelete = await Swal.fire({
      title: "Are you sure?",
      text: "Do you want to delete this user?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, delete it!",
      cancelButtonText: "No, cancel!",
    });
    if (!confirmDelete.isConfirmed) return;

    try {
      const response = await fetch(`${baseURL}/users/${id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        setData((prev) => prev.filter((user) => user.id !== id));
        Swal.fire("Deleted!", "User deleted successfully!", "success");
      } else {
        Swal.fire("Error", "Error deleting user.", "error");
      }
    } catch (error) {
      console.error("Error deleting user:", error);
      Swal.fire("Error", "Error deleting user.", "error");
    }
  };

  const columns = useMemo(() => {
    const baseColumns = [
      { Header: "Sr. No.", Cell: ({ row }) => row.index + 1 },
      { Header: "User Name", accessor: "user_name" },
      { Header: "Email", accessor: "email" },
      { Header: "Phone Number", accessor: "phone_number" },
      { Header: "User Type", accessor: "role" },
    ];

    if (canEdit || canDelete) {
      baseColumns.push({
        Header: "Actions",
        Cell: ({ row }) => (
          <>
            {canEdit && (
              <FaEdit
                style={{ cursor: "pointer", color: "blue", marginRight: 10 }}
                title="Edit User"
                onClick={() => handleEdit(row.original.id)}
              />
            )}
            {canDelete && (
              <FaTrash
                style={{ cursor: "pointer", color: "red" }}
                title="Delete User"
                onClick={() => handleDelete(row.original.id)}
              />
            )}
          </>
        ),
      });
    }

    return baseColumns;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canEdit, canDelete]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch(`${baseURL}/users`);
        const result = await response.json();
        setData(Array.isArray(result) ? result : []);
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (permissionLoading) {
    return <div style={{ padding: 20 }}>Loading permissions…</div>;
  }

  if (!canView) {
    return (
      <div className="main-container">
        <div className="customers-table-container text-center p-5">
          <h4>Access Denied</h4>
          <p>You do not have permission to view User Master.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="main-container">
      <div className="customers-table-container">
        <Row className="mb-3">
          <Col className="d-flex justify-content-between align-items-center">
            <h3>Users</h3>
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

export default UserMasterTable;