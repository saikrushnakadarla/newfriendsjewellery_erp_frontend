import React, { useState, useEffect, useRef, useMemo } from "react";
import InputField from "../../../Pages/InputField/InputField";
import DataTable from "../../../Pages/InputField/TableLayout";
import { FaEdit, FaTrash } from "react-icons/fa";
import axios from "axios";
import baseURL from "../../../../Url/NodeBaseURL";
import usePermission from "../../../../Components/hooks/usePermissions";

const PURITY_OPTIONS = [
  { value: "99.9", label: "99.9%" },
  { value: "99.5", label: "99.5%" },
  { value: "95.0", label: "95.0%" },
];

const normalizePurity = (val) => {
  if (val === null || val === undefined || val === "") return "";
  const num = Number(val);
  if (Number.isNaN(num)) return "";
  const match = PURITY_OPTIONS.find((o) => Number(o.value) === num);
  return match ? match.value : String(val);
};

const EMPTY_FORM = {
  metal_name: "",
  hsn_code: "",
  description: "",
  default_purity: "",
  default_purity_for_rate_entry: "",
  default_purity_for_old_metal: "",
  default_issue_purity: "",
};

function MetalType() {
  const [formData, setFormData] = useState({ ...EMPTY_FORM });
  const [submittedData, setSubmittedData] = useState([]);
  const [editing, setEditing] = useState(null);
  const [errors, setErrors] = useState({});
  const formRef = useRef(null);

  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    loading: permissionLoading,
  } = usePermission("metal_type");

  const fetchData = async () => {
    try {
      const response = await axios.get(`${baseURL}/metaltype`);
      setSubmittedData(response.data);
    } catch (error) {
      console.error("Error fetching data:", error);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const validateMetalName = (value) => /^[A-Za-z\s]+$/.test(value);
  const validatePurity = (value) =>
    value === "" || value === null || value === undefined
      ? true
      : /^[0-9.]+$/.test(String(value));

  const handleChange = (e) => {
    const { name, value } = e.target;
    let updatedValue = value;
    if (name === "metal_name") {
      updatedValue = value.toUpperCase();
    }
    setFormData({ ...formData, [name]: updatedValue });
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const validateForm = () => {
    const formErrors = {};

    if (!formData.metal_name || !validateMetalName(formData.metal_name)) {
      formErrors.metal_name = "Metal Name should contain only alphabets.";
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

    if (!validateForm()) {
      console.warn("Validation failed:", errors);
      return;
    }

    if (editing) {
      if (!canEdit) return;
      try {
        const payload = {
          metal_name: formData.metal_name,
          hsn_code: formData.hsn_code || "",
          description: formData.description || "",
          default_purity:
            formData.default_purity === "" ? null : formData.default_purity,
          default_purity_for_rate_entry:
            formData.default_purity_for_rate_entry === ""
              ? null
              : formData.default_purity_for_rate_entry,
          default_purity_for_old_metal:
            formData.default_purity_for_old_metal === ""
              ? null
              : formData.default_purity_for_old_metal,
          default_issue_purity:
            formData.default_issue_purity === ""
              ? null
              : formData.default_issue_purity,
        };

        await axios.put(`${baseURL}/metaltype/${editing}`, payload);
        alert(`Metal Type updated successfully!`);

        setSubmittedData((prev) =>
          prev.map((item) =>
            (item.metal_type_id ?? item.id) === editing
              ? { ...item, ...payload }
              : item
          )
        );
      } catch (error) {
        console.error("Error updating data:", error);
        alert(
          `Failed to update: ${
            error.response?.data?.message || error.message
          }`
        );
        return;
      }
    } else {
      if (!canCreate) return;
      try {
        const payload = {
          metal_name: formData.metal_name,
          hsn_code: formData.hsn_code || "",
          description: formData.description || "",
          default_purity:
            formData.default_purity === "" ? null : formData.default_purity,
          default_purity_for_rate_entry:
            formData.default_purity_for_rate_entry === ""
              ? null
              : formData.default_purity_for_rate_entry,
          default_purity_for_old_metal:
            formData.default_purity_for_old_metal === ""
              ? null
              : formData.default_purity_for_old_metal,
          default_issue_purity:
            formData.default_issue_purity === ""
              ? null
              : formData.default_issue_purity,
        };

        const response = await axios.post(`${baseURL}/metaltype`, payload);
        alert(`Metal Type created successfully!`);
        setSubmittedData((prev) => [
          ...prev,
          {
            ...payload,
            metal_type_id: response.data.id,
            id: response.data.id,
          },
        ]);
      } catch (error) {
        console.error("Error creating data:", error);
        alert(
          `Failed to create: ${
            error.response?.data?.message || error.message
          }`
        );
        return;
      }
    }

    setFormData({ ...EMPTY_FORM });
    setEditing(null);
    setErrors({});
  };

  // ✅ UPDATED: receive full row so we can show Metal Name in confirm
  const handleDelete = async (row) => {
    if (!canDelete) return;

    const id = row.metal_type_id ?? row.id;
    const name = row.metal_name || "this record";

    const isConfirmed = window.confirm(
      `Are you sure you want to delete "${name}"?`
    );
    if (!isConfirmed) return;

    try {
      await axios.delete(`${baseURL}/metaltype/${id}`);
      setSubmittedData((prev) =>
        prev.filter((item) => (item.metal_type_id ?? item.id) !== id)
      );
    } catch (error) {
      console.error("Error deleting record:", error);
      alert(
        `Failed to delete: ${error.response?.data?.message || error.message}`
      );
    }
  };

  const handleEdit = (id) => {
    if (!canEdit) return;

    const itemToEdit = submittedData.find(
      (item) => (item.metal_type_id ?? item.id) === id
    );
    if (!itemToEdit) {
      console.warn("Record not found for id:", id);
      return;
    }

    setFormData({
      metal_name: itemToEdit.metal_name || "",
      hsn_code: itemToEdit.hsn_code || "",
      description: itemToEdit.description || "",
      default_purity: normalizePurity(itemToEdit.default_purity),
      default_purity_for_rate_entry: normalizePurity(
        itemToEdit.default_purity_for_rate_entry
      ),
      default_purity_for_old_metal: normalizePurity(
        itemToEdit.default_purity_for_old_metal
      ),
      default_issue_purity: normalizePurity(itemToEdit.default_issue_purity),
    });

    setEditing(id);
    setErrors({});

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

    if (canEdit || canDelete) {
      baseColumns.push({
        Header: "Action",
        Cell: ({ row }) => {
          const rowId = row.original.metal_type_id ?? row.original.id;
          return (
            <div className="d-flex align-items-center">
              {canEdit && (
                <button
                  className="action-button edit-button"
                  title="Edit"
                  onClick={() => handleEdit(rowId)}
                >
                  <FaEdit />
                </button>
              )}
              {canDelete && (
                <button
                  className="action-button delete-button"
                  title="Delete"
                  onClick={() => handleDelete(row.original)} // ✅ pass full row
                >
                  <FaTrash />
                </button>
              )}
            </div>
          );
        },
      });
    }

    return baseColumns;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canEdit, canDelete, submittedData]);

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
                  options={PURITY_OPTIONS}
                  error={errors.default_purity}
                />
              </div>
              {errors.default_purity && (
                <p style={{ color: "red", fontSize: "15px" }} className="error-message">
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
                  options={PURITY_OPTIONS}
                  error={errors.default_purity_for_rate_entry}
                />
                {errors.default_purity_for_rate_entry && (
                  <p style={{ color: "red", fontSize: "15px" }} className="error-message">
                    {errors.default_purity_for_rate_entry}
                  </p>
                )}

                <InputField
                  label="Default Purity for Old Metal"
                  name="default_purity_for_old_metal"
                  type="select"
                  value={formData.default_purity_for_old_metal}
                  onChange={handleChange}
                  options={PURITY_OPTIONS}
                  error={errors.default_purity_for_old_metal}
                />
                {errors.default_purity_for_old_metal && (
                  <p style={{ color: "red", fontSize: "15px" }} className="error-message">
                    {errors.default_purity_for_old_metal}
                  </p>
                )}

                <InputField
                  label="Default Issue Purity"
                  name="default_issue_purity"
                  type="select"
                  value={formData.default_issue_purity}
                  onChange={handleChange}
                  options={PURITY_OPTIONS}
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

        <div style={{ marginTop: "20px" }} className="purity-table-container">
          <DataTable columns={columns} data={[...submittedData].reverse()} />
        </div>
      </div>
    </div>
  );
}

export default MetalType;