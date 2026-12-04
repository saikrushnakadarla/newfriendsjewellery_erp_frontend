import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import DataTable from "../../../Pages/InputField/TableLayout";
import { Button, Row, Col, Modal, Form } from "react-bootstrap";
import "./ItemMasterTable.css";
import baseURL from "../../../../Url/NodeBaseURL";
import InputField from "./Inputfield";
import { FaEdit, FaTrash } from "react-icons/fa";
import usePermission from "../../../../Components/hooks/usePermissions";

const ItemMasterTable = () => {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [formData, setFormData] = useState({});
  const [isMaintainTagsChecked, setIsMaintainTagsChecked] = useState(false);

  // Role-based permissions for Category Master
  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    loading: permissionLoading,
  } = usePermission("category_master");

  const [metalOptions, setmetalOptions] = useState([]);
  const [designOptions, setdesignOptions] = useState([]);
  const [dropdownOptions, setDropdownOptions] = useState([]);
  const [taxOptions, setTaxOptions] = useState([]);

  const maintainTagsStyle = !isMaintainTagsChecked;

  // Fetch product data
  const fetchProducts = async () => {
    try {
      const response = await fetch(`${baseURL}/get/products`);
      if (!response.ok) throw new Error("Failed to fetch products");
      const result = await response.json();
      setData(result);
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  // Fetch metal types
  useEffect(() => {
    const fetchMetalTypes = async () => {
      try {
        const response = await axios.get(`${baseURL}/metaltype`);
        const metalTypes = response.data.map((item) => ({
          value: item.metal_name,
          label: item.metal_name,
        }));
        setmetalOptions(metalTypes);
      } catch (error) {
        console.error("Error fetching metal types:", error);
      }
    };
    fetchMetalTypes();
  }, []);

  // Fetch design master
  useEffect(() => {
    const fetchDesignMaster = async () => {
      try {
        const response = await axios.get(`${baseURL}/designmaster`);
        const designMasters = response.data.map((item) => ({
          value: item.design_name,
          label: item.design_name,
        }));
        setdesignOptions(designMasters);
      } catch (error) {
        console.error("Error fetching design masters:", error);
      }
    };
    fetchDesignMaster();
  }, []);

  // Fetch purity
  useEffect(() => {
    const fetchPurity = async () => {
      try {
        const response = await axios.get(`${baseURL}/purity`);
        const purityOptions = response.data.map((item) => ({
          value: item.name,
          label: item.name,
        }));
        setDropdownOptions(purityOptions);
      } catch (error) {
        console.error("Error fetching purity options:", error);
      }
    };
    fetchPurity();
  }, []);

  // Fetch products on mount
  useEffect(() => {
    fetchProducts();
  }, []);

  // Fetch tax slabs
  useEffect(() => {
    const fetchProductIds = async () => {
      try {
        const response = await axios.get(`${baseURL}/get/taxslabs`);
        const options = response.data.map((tax) => ({
          value: tax.TaxSlabName,
          label: tax.TaxSlabName,
          id: tax.TaxSlabID,
        }));
        setTaxOptions(options);
      } catch (error) {
        console.error("Error fetching tax slabs:", error);
      }
    };
    fetchProductIds();
  }, []);

  const handleDelete = async (productId) => {
    if (!window.confirm("Are you sure you want to delete this product?")) return;

    try {
      const response = await fetch(`${baseURL}/delete/products/${productId}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Failed to delete product");
      alert("Product deleted successfully");
      fetchProducts();
    } catch (error) {
      alert(`Error: ${error.message}`);
    }
  };

  const handleUpdate = (product) => {
    setSelectedProduct(product);
    setFormData(product);
    setShowUpdateModal(true);
  };

  const handleUpdateSubmit = async (event) => {
    event.preventDefault();
    try {
      const response = await fetch(
        `${baseURL}/put/products/${selectedProduct.product_id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        }
      );
      if (!response.ok) throw new Error("Failed to update Category");
      alert("Category updated successfully");
      setShowUpdateModal(false);
      fetchProducts();
    } catch (error) {
      alert(`Error: ${error.message}`);
    }
  };

  const handleCheckboxChange = () => {
    setIsMaintainTagsChecked((prev) => {
      const newCheckedState = !prev;
      setFormData((prevFormData) => ({
        ...prevFormData,
        maintain_tags: newCheckedState,
      }));
      return newCheckedState;
    });
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prevFormData) => ({
      ...prevFormData,
      [name]: value,
    }));
  };

  const handleCreate = () => {
    navigate("/itemmaster");
  };

  const columns = useMemo(() => {
    const baseColumns = [
      { Header: "Category Name", accessor: "product_name" },
      { Header: "Barcode", accessor: "rbarcode" },
      { Header: "Metal Type", accessor: "Category" },
      { Header: "Tax", accessor: "tax_slab" },
      { Header: "HSN Code", accessor: "hsn_code" },
      { Header: "Pur Qty", accessor: "pur_qty" },
      { Header: "Pur Weight", accessor: "pur_weight" },
      { Header: "Sale Qty", accessor: "sale_qty" },
      { Header: "Sale Weight", accessor: "sale_weight" },
      { Header: "Bal Qty", accessor: "bal_qty" },
      { Header: "Bal Weight", accessor: "bal_weight" },
    ];

    // Add Actions column only if at least one action is allowed
    if (canEdit || canDelete) {
      baseColumns.push({
        Header: "Actions",
        accessor: "actions",
        Cell: ({ row }) => (
          <div>
            {canEdit && (
              <FaEdit
                style={{ cursor: "pointer", marginLeft: 10, color: "blue" }}
                title="Edit"
                onClick={() => handleUpdate(row.original)}
              />
            )}
            {canDelete && (
              <FaTrash
                style={{ cursor: "pointer", marginLeft: 10, color: "red" }}
                title="Delete"
                onClick={() => handleDelete(row.original.product_id)}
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
        <div className="itemmaster-table-container text-center p-5">
          <h4>Access Denied</h4>
          <p>You do not have permission to view Category Master.</p>
        </div>
      </div>
    );
  }

  if (loading) return <p>Loading...</p>;
  if (error) return <p>Error: {error}</p>;

  return (
    <div className="main-container">
      <div className="itemmaster-table-container">
        <Row className="mb-3">
          <Col className="d-flex justify-content-between align-items-center">
            <h3>Categories</h3>

            {canCreate && (
              <Button
                className="create_but"
                onClick={handleCreate}
                variant="success"
                style={{ backgroundColor: "#a36e29", borderColor: "#a36e29" }}
              >
                + Create
              </Button>
            )}
          </Col>
        </Row>

        <DataTable columns={columns} data={[...data].reverse()} />

        {/* Update Modal */}
        {showUpdateModal && (
          <Modal
            show={showUpdateModal}
            onHide={() => setShowUpdateModal(false)}
            dialogClassName="custom-modal-width"
          >
            <Modal.Header closeButton>
              <Modal.Title>Update Category</Modal.Title>
            </Modal.Header>
            <Modal.Body>
              <Form onSubmit={handleUpdateSubmit} className="form-container">
                <h4 style={{ marginBottom: "15px" }}>Category Details</h4>
                <div className="form-row">
                  <InputField
                    label="Metal Type:"
                    name="Category"
                    type="select"
                    value={formData.Category}
                    onChange={handleChange}
                    options={metalOptions}
                  />
                  <InputField
                    label="Category:"
                    name="product_name"
                    value={formData.product_name}
                    onChange={handleChange}
                  />
                  <InputField
                    label="Rbarcode:"
                    name="rbarcode"
                    value={formData.rbarcode}
                    onChange={handleChange}
                    readOnly
                  />
                </div>
                <div className="form-row">
                  <InputField
                    label="Tax Slab:"
                    name="tax_slab"
                    type="select"
                    value={formData.tax_slab}
                    onChange={handleChange}
                    options={taxOptions}
                  />
                  <InputField
                    label="HSN Code:"
                    name="hsn_code"
                    value={formData.hsn_code}
                    onChange={handleChange}
                  />
                </div>

                <Button
                  className="create_but"
                  type="submit"
                  variant="success"
                  style={{ backgroundColor: "#a36e29", borderColor: "#a36e29" }}
                >
                  Update
                </Button>
              </Form>
            </Modal.Body>
          </Modal>
        )}
      </div>
    </div>
  );
};

export default ItemMasterTable;