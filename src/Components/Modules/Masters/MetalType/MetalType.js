import React, { useState, useEffect, useRef, useMemo } from "react";
import InputField from "../../../Pages/InputField/InputField";
import DataTable from "../../../Pages/InputField/TableLayout";
import { FaEdit, FaTrash } from "react-icons/fa";
import axios from "axios";
import baseURL from "../../../../Url/NodeBaseURL";
import usePermission from "../../../../Components/hooks/usePermissions";

function MetalType() {
  const [formData, setFormData] = useState({
    metal_name: "",
    hsn_code: "",
    description: "",
    default_purity: "",
    default_purity_for_rate_entry: "",
    default_purity_for_old_metal: "",
    default_issue_purity: "",
  });

  const [submittedData, setSubmittedData] = useState([]);
  const [editing, setEditing] = useState(null);
  const [errors, setErrors] = useState({});
  const formRef = useRef(null);
  const containerRef = useRef(null);

  // Role-based permissions for Metal Type
  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    loading: permissionLoading,
  } = usePermission("metal_type");

  // Fetch data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await axios.get(`${baseURL}/metaltype`);
        setSubmittedData(response.data);
      } catch (error) {
        console.error("Error fetching data:", error);
      }
    };
    fetchData();
  }, []);

  // Validation
  const validateMetalName = (value) => /^[A-Za-z\s]+$/.test(value);
  const validateDescription = (value) => value.trim() !== "";
  const validatePurity = (value) => /^[0-9.]+$/.test(value);

  const handleChange = (e) => {
    const { name, value } = e.target;
    let updatedValue = value;
    if (name === "metal_name") {
      updatedValue = value.toUpperCase();
    }
    setFormData({ ...formData, [name]: updatedValue });
  };

  const validateForm = () => {
    const formErrors = {};

    if (!validateMetalName(formData.metal_name)) {
      formErrors.metal_name = "Metal Name should contain only alphabets.";
    }

    if (!validateDescription(formData.description)) {
      formErrors.description = "Description is required.";
    }

    [
      "default_purity",
      "default_purity_for_rate_entry",
      "default_purity_for_old_metal",
      "default_issue_purity",
    ].forEach((field) => {
      if (!validatePurity(formData[field])) {
        formErrors[field] = "Purity should be a valid number.";
      }
    });

    setErrors(formErrors);
    return Object.keys(formErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (editing) {
      if (!canEdit) return; // Block update if denied
      try {
        const response = await axios.put(
          `${baseURL}/metaltype/${editing}`,
          formData
        );
        alert(`Metal Type updated successfully!`);
        setSubmittedData(
          submittedData.map((item) =>
            item.metal_type_id === editing ? { ...item, ...formData } : item
          )
        );
      } catch (error) {
        console.error("Error submitting data:", error);
      }
    } else {
      if (!canCreate) return; // Block create if denied
      try {
        const response = await axios.post(`${baseURL}/metaltype`, formData);
        alert(`Metal Type created successfully!`);
        setSubmittedData([
          ...submittedData,
          { ...formData, metal_type_id: response.data.id },
        ]);
      } catch (error) {
        console.error("Error submitting data:", error);
      }
    }

    setFormData({
      metal_name: "",
      hsn_code: "",
      description: "",
      default_purity: "",
      default_purity_for_rate_entry: "",
      default_purity_for_old_metal: "",
      default_issue_purity: "",
    });
    setEditing(null);
  };

  const handleDelete = async (id) => {
    if (!canDelete) return; // Block delete if denied
    const isConfirmed = window.confirm(
      `Are you sure you want to delete the record with ID ${id}?`
    );
    if (!isConfirmed) return;

    try {
      await axios.delete(`${baseURL}/metaltype/${id}`);
      setSubmittedData((prev) =>
        prev.filter((item) => item.metal_type_id !== id)
      );
    } catch (error) {
      console.error("Error deleting record:", error);
    }
  };

  const handleEdit = (id) => {
    if (!canEdit) return; // Block opening edit form if denied
    const itemToEdit = submittedData.find((item) => item.metal_type_id === id);
    setFormData({ ...itemToEdit });
    setEditing(id);

    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 100);
  };

  const columns = useMemo(() => {
    const baseColumns = [
      { Header: "Sr. No.", Cell: ({ row }) => row.index + 1 },
      { Header: "Metal Name", accessor: "metal_name" },
      { Header: "Default Purity", accessor: "default_purity" },
      {
        Header: "Default Purity for Rate Entry",
        accessor: "default_purity_for_rate_entry",
      },
      {
        Header: "Default Purity for Old Metal",
        accessor: "default_purity_for_old_metal",
      },
      { Header: "Default Issue Purity", accessor: "default_issue_purity" },
    ];

    // Actions column only if edit or delete allowed
    if (canEdit || canDelete) {
      baseColumns.push({
        Header: "Action",
        Cell: ({ row }) => (
          <div className="d-flex align-items-center">
            {canEdit && (
              <button
                className="action-button edit-button"
                title="Edit"
                onClick={() => handleEdit(row.original.metal_type_id)}
              >
                <FaEdit />
              </button>
            )}
            {canDelete && (
              <button
                className="action-button delete-button"
                title="Delete"
                onClick={() => handleDelete(row.original.metal_type_id)}
              >
                <FaTrash />
              </button>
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
          <p>You do not have permission to view Metal Type Master.</p>
        </div>
      </div>
    );
  }

  // Form visible only if user can create or edit
  const showForm = canCreate || canEdit;

  return (
    <div className="main-container">
      <div className="customer-master-container">
        {showForm && (
          <>
            <h3 style={{ textAlign: "center", marginBottom: "30px" }}>
              Metal Type
            </h3>
            <form
              ref={formRef}
              className="customer-master-form"
              onSubmit={handleSubmit}
            >
              <div className="form-row">
                <InputField
                  label="Metal Name"
                  name="metal_name"
                  value={formData.metal_name}
                  onChange={handleChange}
                  required={true}
                  error={errors.metal_name}
                  autoFocus
                />

                <InputField
                  label="Default Purity"
                  name="default_purity"
                  type="select"
                  value={formData.default_purity}
                  onChange={handleChange}
                  options={[
                    { value: "99.9", label: "99.9%" },
                    { value: "99.5", label: "99.5%" },
                    { value: "95.0", label: "95.0%" },
                  ]}
                  error={errors.default_purity}
                />
              </div>
              {errors.default_purity && (
                <p
                  style={{ color: "red", fontSize: "15px" }}
                  className="error-message"
                >
                  {errors.default_purity}
                </p>
              )}

              <div className="form-row">
                <InputField
                  label="Default Purity for Rate Entry"
                  name="default_purity_for_rate_entry"
                  type="select"
                  value={formData.default_purity_for_rate_entry}
                  onChange={handleChange}
                  options={[
                    { value: "99.9", label: "99.9%" },
                    { value: "99.5", label: "99.5%" },
                    { value: "95.0", label: "95.0%" },
                  ]}
                  error={errors.default_purity_for_rate_entry}
                />
                {errors.default_purity_for_rate_entry && (
                  <p
                    style={{ color: "red", fontSize: "15px" }}
                    className="error-message"
                  >
                    {errors.default_purity_for_rate_entry}
                  </p>
                )}

                <InputField
                  label="Default Purity for Old Metal"
                  name="default_purity_for_old_metal"
                  type="select"
                  value={formData.default_purity_for_old_metal}
                  onChange={handleChange}
                  options={[
                    { value: "99.9", label: "99.9%" },
                    { value: "99.5", label: "99.5%" },
                    { value: "95.0", label: "95.0%" },
                  ]}
                  error={errors.default_purity_for_old_metal}
                />
                {errors.default_purity_for_old_metal && (
                  <p
                    style={{ color: "red", fontSize: "15px" }}
                    className="error-message"
                  >
                    {errors.default_purity_for_old_metal}
                  </p>
                )}

                <InputField
                  label="Default Issue Purity"
                  name="default_issue_purity"
                  type="select"
                  value={formData.default_issue_purity}
                  onChange={handleChange}
                  options={[
                    { value: "99.9", label: "99.9%" },
                    { value: "99.5", label: "99.5%" },
                    { value: "95.0", label: "95.0%" },
                  ]}
                  error={errors.default_issue_purity}
                />
              </div>

              <div className="sup-button-container">
                {(editing ? canEdit : canCreate) && (
                  <button type="submit" className="cus-submit-btn">
                    {editing ? "Update" : "Save"}
                  </button>
                )}
              </div>
            </form>
          </>
        )}

        <div
          style={{ marginTop: "20px" }}
          className="purity-table-container"
        >
          <DataTable columns={columns} data={[...submittedData].reverse()} />
        </div>
      </div>
    </div>
  );
}

export default MetalType;