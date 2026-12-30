import React, { useState, useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import DataTable from "../../../Pages/InputField/TableLayout";
import { Button, Row, Col, Modal } from "react-bootstrap";
import baseURL from "../../../../Url/NodeBaseURL";
import axios from "axios";
import InputField from "../../../Pages/InputField/InputField";
import { FaTrash, FaEdit, FaFire, FaTag } from "react-icons/fa";
import "./URDPurchasetable.css";
import usePermission from "../../../../Components/hooks/usePermissions";
import URDTagEntry, { URD_SOURCE } from "./URDTagEntry"; // adjust path

const URDPurchaseTable = () => {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [showEditModal, setShowEditModal] = useState(false);
  const location = useLocation();
  const { mobile } = location.state || {};
  const initialSearchValue = location.state?.mobile || "";
  const [purityOptions, setPurityOptions] = useState([]);
  const [metalOptions, setMetalOptions] = useState([]);
  const [showMeltingModal, setShowMeltingModal] = useState(false);
  const [showTagEntryModal, setShowTagEntryModal] = useState(false);
  const [tagEntryRow, setTagEntryRow] = useState(null);
  const [taggedInvoices, setTaggedInvoices] = useState(new Set());
  const [rates, setRates] = useState({
    rate_24crt: "",
    rate_22crt: "",
    rate_18crt: "",
    rate_16crt: "",
    rate_silver: "",
  });

  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    loading: permissionLoading,
  } = usePermission("urd_purchase");

  const [formData, setFormData] = useState({
    customer_id: "",
    account_name: "",
    mobile: "",
    email: "",
    address1: "",
    address2: "",
    address3: "",
    city: "",
    state: "",
    state_code: "",
    aadhar_card: "",
    gst_in: "",
    pan_card: "",
    urdpurchase_number: "",
  });

  const [productDetails, setProductDetails] = useState({
    product_id: "",
    product_name: "",
    metal: "",
    purity: "",
    hsn_code: "",
    gross: 0,
    dust: 0,
    touch_percent: 0,
    ml_percent: 0,
    eqt_wt: 0,
    remarks: "",
    rate: 0,
    total_amount: 0,
  });

  const [meltingData, setMeltingData] = useState({
    urdpurchase_number: "",
    product_name: "",
    metal: "",
    purity: "",
    gross: 0,
    dust: 0,
    ml_percent: 0,
    eqt_wt: 0,
    rate: 0,
    total_amount: 0,
    after_melting_pure_value: "",
    category: "",
    stock_type: "",
  });
  const [products, setProducts] = useState([]);

  useEffect(() => {
    if (mobile) {
      console.log("Selected Mobile from Dashboard:", mobile);
    }
  }, [mobile]);

  const formatDate = (isoDate) => {
    const date = new Date(isoDate);
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const fetchUrdPurchases = async () => {
    try {
      const response = await fetch(`${baseURL}/get-purchases`);
      const result = await response.json();

      if (response.ok) {
        const formattedData = result.map((purchase) => ({
          customer_id: purchase.customer_id,
          account_name: purchase.account_name,
          mobile: purchase.mobile,
          email: purchase.email,
          address1: purchase.address1,
          address2: purchase.address2,
          city: purchase.city,
          state: purchase.state,
          state_code: purchase.state_code,
          aadhar_card: purchase.aadhar_card,
          gst_in: purchase.gst_in,
          pan_card: purchase.pan_card,
          date: formatDate(purchase.date),
          urdpurchase_number: purchase.urdpurchase_number,
          urdpurchase_id: purchase.urdpurchase_id,
          product_id: purchase.product_id,
          product_name: purchase.product_name,
          metal: purchase.metal,
          purity: purchase.purity,
          hsn_code: purchase.hsn_code,
          gross: purchase.gross,
          dust: purchase.dust,
          touch_percent: purchase.touch_percent,
          ml_percent: purchase.ml_percent,
          eqt_wt: purchase.eqt_wt,
          remarks: purchase.remarks,
          rate: purchase.rate,
          total_amount: purchase.total_amount,
          after_melting_pure_value: purchase.after_melting_pure_value ?? "",
          category: purchase.category ?? "",
          stock_type: purchase.stock_type ?? "",
        }));

        formattedData.sort((a, b) => {
          const aId = Number(a.urdpurchase_id) || 0;
          const bId = Number(b.urdpurchase_id) || 0;
          if (bId !== aId) return bId - aId;
          // fallback: numeric suffix of urdpurchase_number
          const aNum = parseInt(String(a.urdpurchase_number).replace(/\D/g, ""), 10) || 0;
          const bNum = parseInt(String(b.urdpurchase_number).replace(/\D/g, ""), 10) || 0;
          return bNum - aNum;
        });

        setData(formattedData);
      } else {
        console.error("Failed to fetch data:", result.message);
      }
    } catch (error) {
      console.error("Error fetching URD purchases:", error);
    }
  };

  const fetchTaggedInvoices = async () => {
    try {
      const res = await fetch(`${baseURL}/get/opening-tags-entry`);
      const json = await res.json();
      const list = json.result || [];
      const set = new Set(
        list
          .filter((t) => t.Source === URD_SOURCE && t.invoice)
          .map((t) => t.invoice)
      );
      setTaggedInvoices(set);
    } catch (error) {
      console.error("Error fetching tagged invoices:", error);
    }
  };

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await fetch(`${baseURL}/get/products`);
        if (!response.ok) {
          throw new Error("Failed to fetch products");
        }
        const result = await response.json();
        setProducts(result);
      } catch (error) {
        console.error("Error fetching categories:", error);
      }
    };

    fetchProducts();
  }, []);

  useEffect(() => {
    fetchUrdPurchases();
    fetchTaggedInvoices();
  }, []);

  useEffect(() => {
    const fetchAndFilterPurity = async () => {
      try {
        const response = await axios.get(`${baseURL}/purity`);
        const allPurityOptions = response.data;

        const filteredPurityOptions = allPurityOptions.filter(
          (option) =>
            option.metal.toLowerCase() === productDetails.metal.toLowerCase()
        );

        const defaultPurityOption = filteredPurityOptions.find((option) =>
          option.name.toLowerCase().replace(/\s/g, "").includes("22k")
        );

        setPurityOptions(filteredPurityOptions);

        setProductDetails((prevDetails) => ({
          ...prevDetails,
          purity: defaultPurityOption?.name || "",
          purityPercentage: defaultPurityOption?.purity_percentage || 0,
        }));
      } catch (error) {
        console.error("Error fetching purity options:", error);
      }
    };

    if (productDetails.metal) {
      fetchAndFilterPurity();
    }
  }, [productDetails.metal]);

  useEffect(() => {
    const fetchMetalTypes = async () => {
      try {
        const response = await axios.get(`${baseURL}/metaltype`);
        const metalTypes = response.data.map((item) => ({
          value: item.metal_name,
          label: item.metal_name,
          hsn_code: item.hsn_code,
        }));
        setMetalOptions(metalTypes);
      } catch (error) {
        console.error("Error fetching metal types:", error);
      }
    };

    fetchMetalTypes();
  }, []);

  useEffect(() => {
    if (productDetails.metal?.toLowerCase() === "gold") {
      setProductDetails((prevState) => ({
        ...prevState,
        ml_percent: 1,
      }));
    } else if (productDetails.metal?.toLowerCase() === "silver") {
      setProductDetails((prevState) => ({
        ...prevState,
        ml_percent: 3,
      }));
    } else if (!productDetails.metal) {
      setProductDetails((prevState) => ({
        ...prevState,
        ml_percent: "",
      }));
    }
  }, [productDetails.metal]);

  useEffect(() => {
    const fetchLastURDPurchaseNumber = async () => {
      try {
        const response = await axios.get(`${baseURL}/lastURDPurchaseNumber`);
        setFormData((prev) => ({
          ...prev,
          urdpurchase_number: response.data.lastURDPurchaseNumber,
        }));
      } catch (error) {
        console.error("Error fetching estimate number:", error);
      }
    };

    fetchLastURDPurchaseNumber();
  }, []);

  useEffect(() => {
    const fetchCurrentRates = async () => {
      try {
        const response = await axios.get(`${baseURL}/get/current-rates`);
        setRates({
          rate_24crt: response.data.rate_24crt || "",
          rate_22crt: response.data.rate_22crt || "",
          rate_18crt: response.data.rate_18crt || "",
          rate_16crt: response.data.rate_16crt || "",
          rate_silver: response.data.silver_rate || "",
        });
      } catch (error) {
        console.error("Error fetching current rates:", error);
      }
    };

    fetchCurrentRates();
  }, []);

  const normalizePurity = (purity) =>
    purity.toLowerCase().replace(/\s+/g, "");

  useEffect(() => {
    const normalizedMetal = productDetails.metal.toLowerCase();
    const normalizedPurity = normalizePurity(productDetails.purity);

    if (normalizedMetal === "silver" && normalizedPurity === "manual") {
      setProductDetails((prevDetails) => ({
        ...prevDetails,
        rate: rates.rate_silver,
      }));
      return;
    }

    if (normalizedMetal === "gold" && normalizedPurity === "manual") {
      setProductDetails((prevDetails) => ({
        ...prevDetails,
        rate: rates.rate_22crt,
      }));
      return;
    }

    if (normalizedMetal === "silver") {
      setProductDetails((prevDetails) => ({
        ...prevDetails,
        rate: rates.rate_silver,
      }));
      return;
    }

    const currentRate = normalizedPurity.includes("24")
      ? rates.rate_24crt
      : normalizedPurity.includes("22")
        ? rates.rate_22crt
        : normalizedPurity.includes("18")
          ? rates.rate_18crt
          : normalizedPurity.includes("16")
            ? rates.rate_16crt
            : 0;

    setProductDetails((prevDetails) => ({ ...prevDetails, rate: currentRate }));
  }, [productDetails.purity, productDetails.metal, rates]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    setProductDetails((prevDetails) => {
      const updatedDetails = { ...prevDetails, [name]: value };

      if (name === "metal") {
        updatedDetails.purity = "";
        updatedDetails.purityPercentage = "";
        if (value === "Silver") {
          updatedDetails.rate = rates.rate_silver || "0.00";
        } else {
          updatedDetails.rate = "";
        }
      }

      if (name === "purity") {
        if (value !== "Manual") {
          const selectedOption = purityOptions.find(
            (option) => option.name === value
          );
          updatedDetails.purityPercentage = selectedOption
            ? selectedOption.purity_percentage
            : 0;
        } else {
          updatedDetails.purityPercentage = 0;
        }
      } else if (name === "purityPercentage") {
        updatedDetails.purityPercentage = parseFloat(value);
      }

      updatedDetails.eqt_wt = calculateNetWeight({
        ...updatedDetails,
        purityPercentage: updatedDetails.purityPercentage,
      });

      updatedDetails.total_amount = calculateTotalAmount(updatedDetails);

      return updatedDetails;
    });
  };

   const handleMelting = (row) => {
    if (!canEdit) return;
    setMeltingData({
      urdpurchase_number: row.urdpurchase_number,
      product_name: row.product_name,
      metal: row.metal,
      purity: row.purity,
      gross: row.gross,
      dust: row.dust,
      ml_percent: row.ml_percent,
      eqt_wt: row.eqt_wt,
      rate: row.rate,
      total_amount: row.total_amount,
      after_melting_pure_value: row.after_melting_pure_value || "",
      category: row.category || "",
      stock_type: row.stock_type || "",
    });
    setShowMeltingModal(true);
  };

  const handleMeltingInputChange = (e) => {
    const { name, value } = e.target;
    setMeltingData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

    const handleSaveMelting = async () => {
    if (!canEdit) return;

    if (!meltingData.after_melting_pure_value || !meltingData.category) {
      alert("Please enter After Melting Pure Value and select Category.");
      return;
    }

    const isGold = meltingData.metal?.toLowerCase() === "gold";

    if (isGold && !meltingData.stock_type) {
      alert("Please select Stock Type.");
      return;
    }

    try {
      const response = await fetch(
        `${baseURL}/api/urd-purchase/melting/${meltingData.urdpurchase_number}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            after_melting_pure_value: meltingData.after_melting_pure_value,
            category: meltingData.category,
            stock_type: isGold ? meltingData.stock_type : "",
          }),
        }
      );

      if (response.ok) {
        setShowMeltingModal(false);
        alert("Melting details saved successfully.");
        fetchUrdPurchases();
      } else {
        console.error("Failed to save melting details:", await response.json());
      }
    } catch (error) {
      console.error("Error saving melting details:", error);
    }
  };

  const handleTagEntry = (row) => {
    if (!canEdit) return;
    setTagEntryRow(row);
    setShowTagEntryModal(true);
  };

  const calculateNetWeight = ({
    gross,
    dust,
    purity,
    purityPercentage,
    ml_percent,
  }) => {
    const purityPercentageValue =
      purity === "Manual"
        ? parseFloat(purityPercentage) || 0
        : parseFloat(purityPercentage) || 0;

    const grossWeight = parseFloat(gross) || 0;
    const dustWeight = parseFloat(dust) || 0;
    const mlPercentValue = parseFloat(ml_percent) || 0;

    const netWeight =
      ((grossWeight - dustWeight) * (purityPercentageValue - mlPercentValue)) /
      100;
    return parseFloat(netWeight.toFixed(2));
  };

  const calculateTotalAmount = ({ eqt_wt, rate }, currentRate) => {
    const netWeight = Number(eqt_wt) || 0;
    const rateAmount = Number(rate) || Number(currentRate) || 0;
    const totalAmount = netWeight * rateAmount;
    return Number(totalAmount.toFixed(2));
  };

  const handleEdit = (row) => {
    if (!canEdit) return;
    setFormData(row);
    setProductDetails({
      product_id: row.product_id,
      product_name: row.product_name,
      metal: row.metal,
      purity: row.purity,
      hsn_code: row.hsn_code,
      gross: row.gross,
      dust: row.dust,
      touch_percent: row.touch_percent,
      ml_percent: row.ml_percent,
      eqt_wt: row.eqt_wt,
      remarks: row.remarks,
      rate: row.rate,
      total_amount: row.total_amount,
    });
    setShowEditModal(true);
  };

  const handleDelete = async (urdpurchase_number) => {
    if (!canDelete) return;
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this record?"
    );
    if (!confirmDelete) return;

    try {
      const response = await fetch(`${baseURL}/delete/${urdpurchase_number}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
      });

      if (response.ok) {
        setData((prevData) =>
          prevData.filter(
            (item) => item.urdpurchase_number !== urdpurchase_number
          )
        );
        alert("Record deleted successfully.");
      } else {
        console.error("Failed to delete:", await response.json());
      }
    } catch (error) {
      console.error("Error deleting purchase:", error);
    }
  };

  const handleSaveEdit = async () => {
    if (!canEdit) return;
    try {
      const response = await fetch(
        `${baseURL}/api/urd-purchase/${formData.urdpurchase_number}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        }
      );

      if (response.ok) {
        setShowEditModal(false);
        alert("Record updated successfully.");
        fetchUrdPurchases();
      } else {
        console.error("Failed to update:", await response.json());
      }
    } catch (error) {
      console.error("Error updating record:", error);
    }
  };

  const isMeltingSelected = (row) =>
    Boolean(row.after_melting_pure_value) || Boolean(row.category);

  const isTagEntrySelected = (row) =>
    taggedInvoices.has(row.urdpurchase_number);

  const columns = useMemo(() => {
    const baseColumns = [
      {
        Header: "Sr. No.",
        Cell: ({ row }) => row.index + 1,
      },
      { Header: "Customer Name", accessor: "account_name" },
      { Header: "Mobile", accessor: "mobile" },
      { Header: "Date", accessor: "date" },
      { Header: "Purchase No", accessor: "urdpurchase_number" },
      { Header: "Gross Weight", accessor: "gross" },
      { Header: "Dust Weight", accessor: "dust" },
      { Header: "ML%", accessor: "ml_percent" },
      { Header: "Net Weight", accessor: "eqt_wt" },
      { Header: "Rate", accessor: "rate" },
      { Header: "Total Amount", accessor: "total_amount" },
      {
        Header: "After Melting Pure Value",
        accessor: "after_melting_pure_value",
      },
      { Header: "Category", accessor: "category" },
     {
  Header: "Stock Type",
  id: "stock_type",
  accessor: (row) => (row.stock_type === "Normal Gold" ? "Raw Gold" : row.stock_type),
}
    ];

    if (canEdit || canDelete) {
      baseColumns.push({
        Header: "Actions",
        Cell: ({ row }) => {
          const original = row.original;
          const meltingSelected = isMeltingSelected(original);
          const tagSelected = isTagEntrySelected(original);

          const disableMelting = tagSelected;
          const disableTagEntry = meltingSelected;

          return (
            <>
              {canEdit && (
                <FaFire
                  style={{
                    cursor: disableMelting ? "not-allowed" : "pointer",
                    marginLeft: 10,
                    color: disableMelting ? "#ccc" : "orange",
                    opacity: disableMelting ? 0.6 : 1,
                    pointerEvents: disableMelting ? "none" : "auto",
                  }}
                  title={
                    disableMelting ? "Tag Entry already selected" : "Melting"
                  }
                  onClick={() => {
                    if (disableMelting) return;
                    handleMelting(original);
                  }}
                />
              )}
              {canEdit && (
                <FaTag
                  style={{
                    cursor: disableTagEntry ? "not-allowed" : "pointer",
                    marginLeft: 10,
                    color: disableTagEntry ? "#ccc" : "#0d6efd",
                    opacity: disableTagEntry ? 0.6 : 1,
                    pointerEvents: disableTagEntry ? "none" : "auto",
                  }}
                  title={
                    disableTagEntry ? "Melting already selected" : "Tag Entry"
                  }
                  onClick={() => {
                    if (disableTagEntry) return;
                    handleTagEntry(original);
                  }}
                />
              )}
              {canEdit && (
                <FaEdit
                  style={{
                    cursor: "pointer",
                    marginLeft: 10,
                    color: "blue",
                  }}
                  title="Edit"
                  onClick={() => handleEdit(original)}
                />
              )}
              {canDelete && (
                <FaTrash
                  style={{
                    cursor: "pointer",
                    marginLeft: 10,
                    color: "red",
                  }}
                  title="Delete"
                  onClick={() => handleDelete(original.urdpurchase_number)}
                />
              )}
            </>
          );
        },
      });
    }

    return baseColumns;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canEdit, canDelete, data, taggedInvoices]);

  if (permissionLoading) {
    return <div style={{ padding: 20 }}>Loading permissions…</div>;
  }

  if (!canView) {
    return (
      <div className="main-container">
        <div className="payments-table-container text-center p-5">
          <h4>Access Denied</h4>
          <p>You do not have permission to view URD Purchases.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="main-container">
      <div className="payments-table-container">
        <Row className="mb-3">
          <Col className="d-flex justify-content-between align-items-center">
            <h3>URD Purchase</h3>

            {canCreate && (
              <Button
                className="create_but"
                variant="success"
                onClick={() => navigate("/urd_purchase")}
                style={{ backgroundColor: "#a36e29", borderColor: "#a36e29" }}
              >
                + Create
              </Button>
            )}
          </Col>
        </Row>

        <DataTable
          columns={columns}
          data={data}
          initialSearchValue={initialSearchValue}
        />

        {/* Edit Modal */}
        <Modal
          show={showEditModal}
          onHide={() => setShowEditModal(false)}
          dialogClassName="custom-modal-width"
        >
          <Modal.Header closeButton>
            <Modal.Title>Edit Record</Modal.Title>
          </Modal.Header>
          <Modal.Body style={{ backgroundColor: "rgba(163, 110, 41, 0.08)" }}>
            <Row>
              <Col xs={12} md={2}>
                <InputField
                  label="Product"
                  name="product_name"
                  value={productDetails.product_name}
                  onChange={handleInputChange}
                />
              </Col>
              <Col xs={12} md={2}>
                <InputField
                  label="Metal"
                  name="metal"
                  type="select"
                  value={formData.metal}
                  onChange={handleInputChange}
                  options={metalOptions.map((option) => ({
                    value: option.value,
                    label: option.label,
                  }))}
                />
              </Col>
              <Col xs={12} md={2}>
                <InputField
                  label="Purity"
                  type="select"
                  name="purity"
                  value={productDetails.purity}
                  onChange={handleInputChange}
                  options={purityOptions.map((purity) => ({
                    value: purity.name,
                    label: purity.name,
                  }))}
                />
              </Col>
              <Col xs={12} md={2}>
                <InputField
                  label="Gross"
                  type="number"
                  name="gross"
                  value={productDetails.gross}
                  onChange={handleInputChange}
                />
              </Col>
              <Col xs={12} md={2}>
                <InputField
                  label="Dust"
                  type="number"
                  name="dust"
                  value={productDetails.dust}
                  onChange={handleInputChange}
                />
              </Col>
              <Col xs={12} md={1}>
                <InputField
                  label="ML %"
                  type="number"
                  name="ml_percent"
                  value={productDetails.ml_percent}
                  onChange={handleInputChange}
                />
              </Col>
              <Col xs={12} md={2}>
                <InputField
                  label="Net WT"
                  type="number"
                  name="eqt_wt"
                  value={productDetails.eqt_wt}
                  onChange={handleInputChange}
                />
              </Col>
              <Col xs={12} md={2}>
                <InputField
                  label="Rate"
                  name="rate"
                  value={productDetails.rate}
                  onChange={handleInputChange}
                />
              </Col>
              <Col xs={12} md={2}>
                <InputField
                  label="Amount"
                  type="number"
                  name="total_amount"
                  value={productDetails.total_amount}
                  onChange={handleInputChange}
                  readOnly
                />
              </Col>
              <Col xs={12} md={2}>
                <InputField
                  label="Remarks"
                  type="text"
                  name="remarks"
                  value={productDetails.remarks}
                  onChange={handleInputChange}
                />
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="secondary"
              onClick={() => setShowEditModal(false)}
            >
              Cancel
            </Button>
            {canEdit && (
              <Button variant="primary" onClick={handleSaveEdit}>
                Save Changes
              </Button>
            )}
          </Modal.Footer>
        </Modal>

        {/* Melting Modal */}
        <Modal
          show={showMeltingModal}
          onHide={() => setShowMeltingModal(false)}
          dialogClassName="custom-modal-width"
        >
          <Modal.Header closeButton>
            <Modal.Title>
              Melting Details - {meltingData.urdpurchase_number}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body style={{ backgroundColor: "rgba(163, 110, 41, 0.08)" }}>
            <Row>
              <Col xs={12} md={4}>
                <InputField
                  label="Product"
                  name="product_name"
                  value={meltingData.product_name}
                  onChange={handleMeltingInputChange}
                  readOnly
                />
              </Col>
              <Col xs={12} md={4}>
                <InputField
                  label="Metal"
                  name="metal"
                  value={meltingData.metal}
                  onChange={handleMeltingInputChange}
                  readOnly
                />
              </Col>
              <Col xs={12} md={4}>
                <InputField
                  label="Purity"
                  name="purity"
                  value={meltingData.purity}
                  onChange={handleMeltingInputChange}
                  readOnly
                />
              </Col>
              <Col xs={12} md={4}>
                <InputField
                  label="Gross"
                  name="gross"
                  value={meltingData.gross}
                  onChange={handleMeltingInputChange}
                  readOnly
                />
              </Col>
              <Col xs={12} md={4}>
                <InputField
                  label="Dust"
                  name="dust"
                  value={meltingData.dust}
                  onChange={handleMeltingInputChange}
                  readOnly
                />
              </Col>
              <Col xs={12} md={4}>
                <InputField
                  label="ML %"
                  name="ml_percent"
                  value={meltingData.ml_percent}
                  onChange={handleMeltingInputChange}
                  readOnly
                />
              </Col>
              <Col xs={12} md={4}>
                <InputField
                  label="Net WT"
                  name="eqt_wt"
                  value={meltingData.eqt_wt}
                  onChange={handleMeltingInputChange}
                  readOnly
                />
              </Col>
              <Col xs={12} md={4}>
                <InputField
                  label="Rate"
                  name="rate"
                  value={meltingData.rate}
                  onChange={handleMeltingInputChange}
                  readOnly
                />
              </Col>
              <Col xs={12} md={4}>
                <InputField
                  label="Amount"
                  name="total_amount"
                  value={meltingData.total_amount}
                  onChange={handleMeltingInputChange}
                  readOnly
                />
              </Col>
              <Col xs={12} md={4}>
                <InputField
                  label="After Melting Pure Value"
                  type="number"
                  name="after_melting_pure_value"
                  value={meltingData.after_melting_pure_value}
                  onChange={handleMeltingInputChange}
                />
              </Col>
              <Col xs={12} md={4}>
                <InputField
                  label="Category"
                  type="select"
                  name="category"
                  value={meltingData.category}
                  onChange={handleMeltingInputChange}
                  options={products.map((product) => ({
                    value:
                      product.product_name ||
                      product.name ||
                      product.category,
                    label:
                      product.product_name ||
                      product.name ||
                      product.category,
                  }))}
                />
              </Col>
                            {meltingData.metal?.toLowerCase() === "gold" && (
                <Col xs={12} md={4}>
                  <InputField
                    label="Stock Type"
                    type="select"
                    name="stock_type"
                    value={meltingData.stock_type}
                    onChange={handleMeltingInputChange}
                    options={[
                     { value: "Normal Gold", label: "Raw Gold" },
                      { value: "Gold Ornaments", label: "Gold Ornaments" },
                    ]}
                  />
                </Col>
              )}
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="secondary"
              onClick={() => setShowMeltingModal(false)}
            >
              Cancel
            </Button>
            {canEdit && (
              <Button variant="primary" onClick={handleSaveMelting}>
                Save Melting Details
              </Button>
            )}
          </Modal.Footer>
        </Modal>

        {/* Tag Entry Modal */}
        {showTagEntryModal && tagEntryRow && (
          <URDTagEntry
            row={tagEntryRow}
            onClose={() => {
              setShowTagEntryModal(false);
              setTagEntryRow(null);
              fetchUrdPurchases();
              fetchTaggedInvoices();
            }}
          />
        )}
      </div>
    </div>
  );
};

export default URDPurchaseTable;