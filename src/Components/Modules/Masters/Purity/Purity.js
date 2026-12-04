import React, { useState, useEffect, useRef, useMemo } from "react";
import InputField from "../../../Pages/InputField/InputField";
import DataTable from "../../../Pages/InputField/TableLayout";
import { FaEdit, FaTrash } from "react-icons/fa";
import axios from "axios";
import baseURL from "../../../../Url/NodeBaseURL";
import usePermission from "../../../../Components/hooks/usePermissions";

function Purity() {
  const [formData, setFormData] = useState({
    name: "",
    metal: "",
    purity_percentage: "",
    purity: "",
    urd_purity: "",
    desc: "",
    old_purity_desc: "",
    cut_issue: "",
    skin_print: "",
  });

  const formRef = useRef(null);
  const [submittedData, setSubmittedData] = useState([]);
  const [editMode, setEditMode] = useState(false);
  const [editId, setEditId] = useState(null);
  const [errors, setErrors] = useState({});

  // Role-based permissions for Purity module
  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    loading: permissionLoading,
  } = usePermission("purity");

  // Load data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await axios.get(`${baseURL}/purity`);
        setSubmittedData(response.data);
      } catch (error) {
        console.error("Error fetching data:", error);
      }
    };
    fetchData();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    let updatedValue = value;
    if (name === "name" || name === "metal") {
      updatedValue = value.toUpperCase();
    }
    setFormData({ ...formData, [name]: updatedValue });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (editMode) {
      if (!canEdit) return; // Block edit submission if denied
      try {
        const response = await axios.put(
          `${baseURL}/purity/${editId}`,
          formData
        );
        console.log("Data updated:", response.data);
        setSubmittedData(
          submittedData.map((item) =>
            item.purity_id === editId
              ? { ...formData, purity_id: editId }
              : item
          )
        );
        resetForm();
        alert(`Purity updated successfully!`);
      } catch (error) {
        console.error("Error updating data:", error);
      }
    } else {
      if (!canCreate) return; // Block create submission if denied
      try {
        const response = await axios.post(`${baseURL}/purity`, formData);
        console.log("Data submitted:", response.data);
        setSubmittedData([
          ...submittedData,
          { ...formData, purity_id: response.data.id },
        ]);
        resetForm();
        alert(`Purity created successfully!`);
      } catch (error) {
        console.error("Error submitting data:", error);
      }
    }
  };

  const handleEdit = (row) => {
    if (!canEdit) return; // Prevent opening edit mode if denied
    setEditMode(true);
    setEditId(row.purity_id);
    setFormData({ ...row });
    setErrors({});

    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 100);
  };

  const handleDelete = async (id) => {
    if (!canDelete) return; // Prevent deletion if denied
    const isConfirmed = window.confirm(
      `Are you sure you want to delete the record with ID ${id}?`
    );
    if (!isConfirmed) return;

    try {
      await axios.delete(`${baseURL}/purity/${id}`);
      setSubmittedData((prev) => prev.filter((item) => item.purity_id !== id));
      console.log(`Record with ID ${id} deleted successfully.`);
    } catch (error) {
      console.error("Error deleting record:", error);
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      metal: "",
      purity_percentage: "",
      purity: "",
      urd_purity: "",
      desc: "",
      old_purity_desc: "",
      cut_issue: "",
      skin_print: "",
    });
    setEditMode(false);
    setEditId(null);
    setErrors({});
  };

  const columns = useMemo(() => {
    const baseColumns = [
      { Header: "Sr. No.", Cell: ({ row }) => row.index + 1 },
      { Header: "Name", accessor: "name" },
      { Header: "Metal", accessor: "metal" },
      { Header: "Purity %", accessor: "purity_percentage" },
      { Header: "Purity", accessor: "purity" },
      { Header: "URD Purity", accessor: "urd_purity" },
      { Header: "DESC", accessor: "desc" },
      { Header: "Old Purity Desc", accessor: "old_purity_desc" },
      { Header: "Cut Issue", accessor: "cut_issue" },
      { Header: "Skin Print", accessor: "skin_print" },
    ];

    // Actions column only if edit or delete allowed
    if (canEdit || canDelete) {
      baseColumns.push({
        Header: "Action",
        Cell: ({ row }) => (
          <div>
            {canEdit && (
              <FaEdit
                style={{ cursor: "pointer", marginLeft: 10, color: "blue" }}
                title="Edit"
                onClick={() => handleEdit(row.original)}
              />
            )}
            {canDelete && (
              <FaTrash
                style={{ cursor: "pointer", marginLeft: 10, color: "red" }}
                title="Delete"
                onClick={() => handleDelete(row.original.purity_id)}
              />
            )}
          </div>
        ),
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
        <div className="customer-master-container text-center p-5">
          <h4>Access Denied</h4>
          <p>You do not have permission to view Purity Master.</p>
        </div>
      </div>
    );
  }

  // Form should show only if user can create OR edit
  const showForm = canCreate || canEdit;

  return (
    <div className="main-container">
      <div className="customer-master-container">
        {showForm && (
          <>
            <h3 style={{ textAlign: "center", marginBottom: "30px" }}>
              {editMode ? "Edit Purity" : "Add Purity"}
            </h3>
            <form
              ref={formRef}
              className="customer-master-form"
              onSubmit={handleSubmit}
              onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            >
              <div className="form-row">
                <InputField
                  label="Purity Name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required={true}
                  error={errors.name}
                  autoFocus
                />
                <InputField
                  label="Metal"
                  name="metal"
                  value={formData.metal}
                  onChange={handleChange}
                  error={errors.metal}
                />
                <InputField
                  label="Purity %"
                  name="purity_percentage"
                  value={formData.purity_percentage}
                  onChange={handleChange}
                  error={errors.purity_percentage}
                />
                <InputField
                  label="Purity"
                  name="purity"
                  value={formData.purity}
                  onChange={handleChange}
                  error={errors.purity}
                />
                <InputField
                  label="URD Purity"
                  name="urd_purity"
                  value={formData.urd_purity}
                  onChange={handleChange}
                  error={errors.urd_purity}
                />
              </div>

              <div className="form-row">
                <InputField
                  label="DESC"
                  name="desc"
                  value={formData.desc}
                  onChange={handleChange}
                  error={errors.desc}
                />
                <InputField
                  label="Old Purity Desc"
                  name="old_purity_desc"
                  value={formData.old_purity_desc}
                  onChange={handleChange}
                  error={errors.old_purity_desc}
                />
                <InputField
                  label="Cut Issue"
                  name="cut_issue"
                  value={formData.cut_issue}
                  onChange={handleChange}
                  error={errors.cut_issue}
                />
                <InputField
                  label="Skin Print"
                  name="skin_print"
                  value={formData.skin_print}
                  onChange={handleChange}
                  error={errors.skin_print}
                />
              </div>

              <div className="sup-button-container">
                {/* Show submit button only if allowed */}
                {(editMode ? canEdit : canCreate) && (
                  <button type="submit" className="cus-submit-btn">
                    {editMode ? "Update" : "Save"}
                  </button>
                )}
              </div>
            </form>
          </>
        )}

        <div style={{ marginTop: "20px" }} className="purity-table-container">
          <DataTable columns={columns} data={[...submittedData].reverse()} />
        </div>
      </div>
    </div>
  );
}

export default Purity;