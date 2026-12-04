import React, { useState, useEffect, useMemo } from "react";
import InputField from "../../../Pages/InputField/InputField";
import DataTable from "../../../Pages/InputField/TableLayout";
import { FaEdit, FaTrash } from "react-icons/fa";
import axios from "axios";
import baseURL from "../../../../Url/NodeBaseURL";
import usePermission from "../../../../Components/hooks/usePermissions";

// Validation functions
const validateMetal = (value) => /^[a-zA-Z]+$/.test(value);
const validateShortId = (value) => /^[a-zA-Z0-9]+$/.test(value);
const validateItemType = (value) => value.trim() !== "";
const validateDesignItem = (value) => /^[a-zA-Z]+$/.test(value);
const validateDesignName = (value) => /^[a-zA-Z]+$/.test(value);
const validateWastagePercentage = (value) =>
  !isNaN(value) && value >= 0 && value <= 100;
const validateMakingCharge = (value) => !isNaN(value);
const validateDesignShortCode = (value) => /^[a-zA-Z0-9]+$/.test(value);
const validateBrandCategory = (value) => value.trim() !== "";
const validateMcType = (value) => value.trim() !== "";

function DesignMaster() {
  const [formData, setFormData] = useState({
    metal: "",
    short_id: "",
    item_type: "",
    design_item: "",
    design_name: "",
    wastage_percentage: "",
    making_charge: "",
    design_short_code: "",
    brand_category: "",
    mc_type: "",
  });

  const [submittedData, setSubmittedData] = useState([]);
  const [editMode, setEditMode] = useState(false);
  const [editId, setEditId] = useState(null);
  const [errors, setErrors] = useState({});
  const [metalOptions, setmetalOptions] = useState([]);

  // Role-based permissions
  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    loading: permissionLoading,
  } = usePermission("design_master");

  // Fetch design master data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await axios.get(`${baseURL}/designmaster`);
        setSubmittedData(response.data);
      } catch (error) {
        console.error("Error fetching data:", error);
      }
    };
    fetchData();
  }, []);

  // Fetch metal types
  useEffect(() => {
    const fetchMetalTypes = async () => {
      try {
        const response = await axios.get(`${baseURL}/metaltype`);
        const metalTypes = response.data.map((item) => ({
          value: item.metal_name,
          label: item.metal_name,
          id: item.metal_type_id,
          hsn_code: item.hsn_code,
        }));
        setmetalOptions(metalTypes);
      } catch (error) {
        console.error("Error fetching metal types:", error);
      }
    };
    fetchMetalTypes();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });

    let error = "";
    if (name === "metal" && !validateMetal(value))
      error = "Invalid Metal (only alphabets allowed)";
    else if (name === "short_id" && !validateShortId(value))
      error = "Invalid Short ID (only alphanumeric allowed)";
    else if (name === "item_type" && !validateItemType(value))
      error = "Item Type is required";
    else if (name === "design_item" && !validateDesignItem(value))
      error = "Invalid Design Item";
    else if (name === "design_name" && !validateDesignName(value))
      error = "Invalid Design Name";
    else if (name === "wastage_percentage" && !validateWastagePercentage(value))
      error = "Invalid Wastage Percentage";
    else if (name === "making_charge" && !validateMakingCharge(value))
      error = "Invalid Making Charge";
    else if (name === "design_short_code" && !validateDesignShortCode(value))
      error = "Invalid Design Short Code";
    else if (name === "brand_category" && !validateBrandCategory(value))
      error = "Brand/Category is required";
    else if (name === "mc_type" && !validateMcType(value))
      error = "MC Type is required";

    setErrors({ ...errors, [name]: error });
  };

  const validateForm = () => {
    const newErrors = {};
    if (!validateMetal(formData.metal))
      newErrors.metal = "Invalid Metal (only alphabets allowed)";
    if (!validateShortId(formData.short_id))
      newErrors.short_id = "Invalid Short ID";
    if (!validateItemType(formData.item_type))
      newErrors.item_type = "Item Type is required";
    if (!validateDesignItem(formData.design_item))
      newErrors.design_item = "Invalid Design Item";
    if (!validateDesignName(formData.design_name))
      newErrors.design_name = "Invalid Design Name";
    if (!validateWastagePercentage(formData.wastage_percentage))
      newErrors.wastage_percentage = "Invalid Wastage Percentage";
    if (!validateMakingCharge(formData.making_charge))
      newErrors.making_charge = "Invalid Making Charge";
    if (!validateDesignShortCode(formData.design_short_code))
      newErrors.design_short_code = "Invalid Design Short Code";
    if (!validateBrandCategory(formData.brand_category))
      newErrors.brand_category = "Brand/Category is required";
    if (!validateMcType(formData.mc_type))
      newErrors.mc_type = "MC Type is required";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (editMode) {
      if (!canEdit) return; // Block update if denied
      try {
        const response = await axios.put(
          `${baseURL}/designmaster/${editId}`,
          formData
        );
        setSubmittedData(
          submittedData.map((item) =>
            item.design_id === editId
              ? { ...formData, design_id: editId }
              : item
          )
        );
        alert(`Design Name updated successfully!`);
        resetForm();
      } catch (error) {
        console.error("Error updating data:", error);
      }
    } else {
      if (!canCreate) return; // Block create if denied
      try {
        const response = await axios.post(
          `${baseURL}/designmaster`,
          formData
        );
        setSubmittedData([
          ...submittedData,
          { ...formData, design_id: response.data.id },
        ]);
        alert(`Design Name added successfully!`);
        resetForm();
      } catch (error) {
        console.error("Error submitting data:", error);
      }
    }
  };

  const handleEdit = (row) => {
    if (!canEdit) return; // Block opening edit mode if denied
    setEditMode(true);
    setEditId(row.design_id);
    setFormData({ ...row });
  };

  const handleDelete = async (id) => {
    if (!canDelete) return; // Block delete if denied
    const isConfirmed = window.confirm(
      `Are you sure you want to delete the record with ID ${id}?`
    );
    if (!isConfirmed) return;

    try {
      await axios.delete(`${baseURL}/designmaster/${id}`);
      setSubmittedData((prev) =>
        prev.filter((item) => item.design_id !== id)
      );
    } catch (error) {
      console.error("Error deleting record:", error);
    }
  };

  const resetForm = () => {
    setFormData({
      metal: "",
      short_id: "",
      item_type: "",
      design_item: "",
      design_name: "",
      wastage_percentage: "",
      making_charge: "",
      design_short_code: "",
      brand_category: "",
      mc_type: "",
    });
    setEditMode(false);
    setEditId(null);
    setErrors({});
  };

  const columns = useMemo(() => {
    const baseColumns = [
      { Header: "Sr. No.", Cell: ({ row }) => row.index + 1 },
      { Header: "Metal", accessor: "metal" },
      { Header: "Short Id", accessor: "short_id" },
      { Header: "Item Type", accessor: "item_type" },
      { Header: "Design Name", accessor: "design_name" },
      { Header: "Wastage Percentage", accessor: "wastage_percentage" },
      { Header: "Making Charge", accessor: "making_charge" },
      { Header: "Design Short Code", accessor: "design_short_code" },
      { Header: "Brand/Category", accessor: "brand_category" },
      { Header: "MC Type", accessor: "mc_type" },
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
                onClick={() => handleDelete(row.original.design_id)}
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
          <p>You do not have permission to view Design Master.</p>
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
              Design Master
            </h3>
            <form className="customer-master-form" onSubmit={handleSubmit}>
              <div className="form-row">
                <InputField
                  label="Metal Type"
                  name="metal"
                  type="select"
                  value={formData.metal}
                  onChange={handleChange}
                  options={metalOptions.map((option) => ({
                    value: option.value,
                    label: option.label,
                  }))}
                  error={errors.metal}
                  autoFocus
                />

                <InputField
                  label="Short Id"
                  name="short_id"
                  value={formData.short_id}
                  onChange={handleChange}
                  error={errors.short_id}
                />

                <InputField
                  label="Item Type"
                  name="item_type"
                  value={formData.item_type}
                  onChange={handleChange}
                  error={errors.item_type}
                />

                <InputField
                  label="Design Name"
                  name="design_name"
                  value={formData.design_name}
                  onChange={handleChange}
                  required={true}
                  error={errors.design_name}
                />
              </div>

              <div className="form-row">
                <InputField
                  label="Wastage %"
                  name="wastage_percentage"
                  value={formData.wastage_percentage}
                  onChange={handleChange}
                  error={errors.wastage_percentage}
                />

                <InputField
                  label="Making Charge"
                  name="making_charge"
                  value={formData.making_charge}
                  onChange={handleChange}
                  error={errors.making_charge}
                />

                <InputField
                  label="Design Short Code"
                  name="design_short_code"
                  value={formData.design_short_code}
                  onChange={handleChange}
                  error={errors.design_short_code}
                />

                <InputField
                  label="Brand/Category"
                  name="brand_category"
                  value={formData.brand_category}
                  onChange={handleChange}
                  error={errors.brand_category}
                />

                <InputField
                  label="MC Type"
                  name="mc_type"
                  type="select"
                  value={formData.mc_type}
                  onChange={handleChange}
                  options={[
                    { value: "By Fixed", label: "By Fixed" },
                    { value: "By Weight", label: "By Weight" },
                  ]}
                  error={errors.mc_type}
                />
              </div>

              <div className="sup-button-container">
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

export default DesignMaster;