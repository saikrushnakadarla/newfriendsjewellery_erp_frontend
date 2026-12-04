import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import DataTable from "../../../Pages/InputField/TableLayout";
import { Button, Row, Col } from "react-bootstrap";
import Swal from "sweetalert2";
import { FaEdit, FaTrash } from "react-icons/fa";
import baseURL from "../../../../Url/NodeBaseURL";
import usePermission from "../../../../Components/hooks/usePermissions";

const SubCategoryTable = () => {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  // Role-based permissions for Sub Category
  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    loading: permissionLoading,
  } = usePermission("subcategory_master");

  // Navigate to the edit page with the selected subcategory ID
  const handleEdit = (subcategory_id) => {
    const userLocation = "User's Location";
    navigate(`/subcategory/${subcategory_id}`, {
      state: { subcategory_id, location: userLocation },
    });
  };

  // Delete handler
  const handleDelete = async (subcategory_id) => {
    try {
      const result = await Swal.fire({
        title: "Are you sure?",
        text: "Do you want to delete this subcategory!",
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Yes, delete it!",
        cancelButtonText: "No, cancel!",
      });

      if (!result.isConfirmed) return;

      const response = await fetch(
        `${baseURL}/subcategory/${subcategory_id}`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ subcategory_id }),
        }
      );

      if (!response.ok) throw new Error("Failed to delete subcategory");

      Swal.fire("Deleted!", "Your subcategory has been deleted.", "success");
      setData((prev) =>
        prev.filter((item) => item.subcategory_id !== subcategory_id)
      );
    } catch (error) {
      console.error("Error deleting subcategory:", error);
      Swal.fire("Error", "Failed to delete the subcategory.", "error");
    }
  };

  // Table columns configuration (respects permissions)
  const columns = useMemo(() => {
    const baseColumns = [
      {
        Header: "Sr. No.",
        Cell: ({ row }) => row.index + 1,
      },
      {
        Header: "Metal Type",
        accessor: "metal_type",
      },
      {
        Header: "Category",
        accessor: "category",
      },
      {
        Header: "Sub Category",
        accessor: "sub_category_name",
      },
      {
        Header: "Prefix",
        accessor: "prefix",
      },
      {
        Header: "Purity",
        accessor: "purity",
      },
      {
        Header: "Selling Purity",
        accessor: "selling_purity",
      },
      {
        Header: "Printing Purity",
        accessor: "printing_purity",
      },
    ];

    // Actions column: show only if edit or delete is allowed
    if (canEdit || canDelete) {
      baseColumns.push({
        Header: "Actions",
        Cell: ({ row }) => (
          <div>
            {canEdit && (
              <FaEdit
                style={{ cursor: "pointer", color: "blue", marginRight: 10 }}
                title="Edit"
                onClick={() => handleEdit(row.original.subcategory_id)}
              />
            )}
            {canDelete && (
              <FaTrash
                style={{ cursor: "pointer", color: "red" }}
                title="Delete"
                onClick={() => handleDelete(row.original.subcategory_id)}
              />
            )}
          </div>
        ),
      });
    }

    return baseColumns;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canEdit, canDelete]);

  // Fetch data from the API
  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch(`${baseURL}/subcategory`);
        if (!response.ok) throw new Error("Failed to fetch data");

        const result = await response.json();
        let sortedData = [];

        if (Array.isArray(result)) {
          sortedData = result.sort(
            (a, b) => new Date(b.created_at) - new Date(a.created_at)
          );
        } else if (result && Array.isArray(result.data)) {
          sortedData = result.data.sort(
            (a, b) => new Date(b.created_at) - new Date(a.created_at)
          );
        } else {
          throw new Error("Unexpected API response format");
        }

        setData(sortedData);
      } catch (error) {
        console.error("Error fetching data:", error);
        Swal.fire("Error", "Failed to load data from the server.", "error");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleCreate = () => {
    navigate("/subcategory");
  };

  // Permission gates
  if (permissionLoading) {
    return <div style={{ padding: 20 }}>Loading permissions…</div>;
  }

  if (!canView) {
    return (
      <div className="main-container">
        <div className="customers-table-container text-center p-5">
          <h4>Access Denied</h4>
          <p>You do not have permission to view Sub Category Master.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="main-container">
      <div className="customers-table-container">
        <Row className="mb-3">
          <Col className="d-flex justify-content-between align-items-center">
            <h3>Sub Category</h3>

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

export default SubCategoryTable;