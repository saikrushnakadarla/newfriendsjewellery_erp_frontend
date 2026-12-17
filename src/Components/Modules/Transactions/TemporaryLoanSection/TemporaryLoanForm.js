import React, { useState, useEffect } from "react";
import { Container, Form, Row, Col, Button } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Swal from "sweetalert2";
import baseURL from "../../../../Url/NodeBaseURL";
import InputField from "../SalesForm/InputfieldSales";
import CustomerDetails from "../OrderSection/CustomerDetails";
import ProductDetails from "../OrderSection/ProductDetails";
import ProductTable from "../OrderSection/ProductTable";
import useProductHandlers from "../OrderSection/hooks/useProductHandlers";
import useCalculations from "../OrderSection/hooks/useCalculations";
import "../Sales/SalesForm.css";
import "../OrderSection/OrderForm.css";

const today = () => new Date().toISOString().split("T")[0];

const TemporaryLoanForm = () => {
  const navigate = useNavigate();

  const [customers, setCustomers] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [customerImage, setCustomerImage] = useState("");
  const [items, setItems] = useState([]);
  const [editIndex, setEditIndex] = useState(null);
  const [saving, setSaving] = useState(false);
  const [info, setInfo] = useState({
    loan_number: "",
    date: today(),
    return_date: "",
    occasion: "",
    remarks: "",
  });

  const setInfoField = (name) => (e) =>
    setInfo((prev) => ({ ...prev, [name]: e.target.value }));

  const productHandlers = useProductHandlers();
  const { formData, setFormData, data } = productHandlers;
  useCalculations(formData, setFormData);

  // Fetch customers and workers
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${baseURL}/get/account-details`);
        if (!res.ok) throw new Error("Failed to fetch customers");
        const result = await res.json();
        setCustomers(
          result.filter(
            (i) => i.account_group === "CUSTOMERS" || i.account_group === "SUPPLIERS"
          )
        );
        setWorkers(result.filter((i) => i.account_group === "Employee Compensation"));
      } catch (e) {
        console.error("Error fetching customers:", e);
      }
    })();
  }, []);

  // Fetch next unique loan number
  useEffect(() => {
    (async () => {
      try {
        const res = await axios.get(`${baseURL}/lastLoanNumber`);
        setInfo((p) => ({ ...p, loan_number: res.data.lastLoanNumber }));
      } catch (e) {
        console.error("Error fetching loan number:", e);
      }
    })();
  }, []);

  const emptyCustomer = {
    customer_id: "", account_name: "", mobile: "", email: "", address1: "",
    address2: "", city: "", pincode: "", state: "", state_code: "",
    aadhar_card: "", gst_in: "", pan_card: "",
  };

  const handleCustomerChange = (customerId) => {
    const c = customers.find((x) => String(x.account_id) === String(customerId));
    if (c) {
      setFormData((prev) => ({
        ...prev,
        customer_id: customerId,
        account_name: c.account_name || "",
        mobile: c.mobile || "",
        email: c.email || "",
        address1: c.address1 || "",
        address2: c.address2 || "",
        city: c.city || "",
        pincode: c.pincode || "",
        state: c.state || "",
        state_code: c.state_code || "",
        aadhar_card: c.aadhar_card || "",
        gst_in: c.gst_in || "",
        pan_card: c.pan_card || "",
      }));
      setCustomerImage(c.images?.length ? c.images[0].filename : "");
    } else {
      setFormData((prev) => ({ ...prev, ...emptyCustomer }));
      setCustomerImage("");
    }
  };

  const handleAddCustomer = (mobile) => {
    navigate("/customermaster", { state: { from: "/temporaryloan", mobile } });
  };

  const resetProductFields = () => {
    setFormData((prev) => ({
      ...prev,
      code: "", product_id: "", opentag_id: "", metal: "", product_name: "",
      metal_type: "", design_name: "", purity: "", category: "", sub_category: "",
      gross_weight: "", stone_weight: "", weight_bw: "", stone_price: "",
      va_on: "Gross Weight", va_percent: "", wastage_weight: "", total_weight_av: "",
      mc_on: "MC %", mc_per_gram: "", making_charges: "", rate: "", rate_amt: "",
      tax_percent: "", tax_amt: "", hm_charges: "60.00", total_price: "", qty: "",
      imagePreview: null, remarks: "", size: "",
    }));
  };

  // Safe replacement for clearImage in useProductHandlers (that one wipes the whole form)
  const clearImage = () => {
    setFormData((prev) => ({ ...prev, imagePreview: null }));
    if (productHandlers.fileInputRef?.current) {
      productHandlers.fileInputRef.current.value = "";
    }
  };

  // The loaned ornament must be a real stock tag with status Available
  const isAvailableTag = (code) =>
    data.some((t) => String(t.PCode_BarCode) === String(code));

  const handleAdd = () => {
    if (!formData.code || !isAvailableTag(formData.code)) {
      Swal.fire(
        "Select a tagged ornament",
        "Please choose a barcode of an Available stock item.",
        "warning"
      );
      return;
    }
    if (items.some((i) => String(i.code) === String(formData.code))) {
      Swal.fire("Already added", "This ornament is already in the list.", "warning");
      return;
    }
    setItems((prev) => [...prev, { ...formData }]);
    resetProductFields();
  };

  const handleEdit = (index) => {
    setEditIndex(index);
    setFormData((prev) => ({ ...prev, ...items[index] }));
  };

  const handleUpdate = () => {
    setItems((prev) => prev.map((it, i) => (i === editIndex ? { ...formData } : it)));
    setEditIndex(null);
    resetProductFields();
  };

  const handleDelete = (index) => {
    if (window.confirm("Are you sure you want to delete this item?")) {
      setItems((prev) => prev.filter((_, i) => i !== index));
    }
  };

  const totalPrice = items.reduce((sum, it) => sum + (parseFloat(it.total_price) || 0), 0);

  const handleSave = async () => {
    if (!formData.account_name || !formData.mobile)
      return Swal.fire("Missing", "Please select the Customer", "warning");
    if (!items.length)
      return Swal.fire("Missing", "Please add at least one ornament", "warning");
    if (!info.return_date)
      return Swal.fire("Missing", "Please select the Return Date", "warning");
    if (info.return_date < info.date)
      return Swal.fire("Invalid", "Return Date cannot be before the Date", "warning");

    const payload = {
      loan: {
        ...info,
        customer_id: formData.customer_id,
        account_name: formData.account_name,
        mobile: formData.mobile,
        email: formData.email,
        address1: formData.address1,
        city: formData.city,
        pincode: formData.pincode,
        state: formData.state,
        state_code: formData.state_code,
        worker_name: formData.worker_name || "",
        worker_mobile: formData.worker_mobile || "",
      },
      items: items.map((it) => ({
        opentag_id: it.opentag_id, code: it.code, product_id: it.product_id,
        category: it.category, product_name: it.product_name, metal_type: it.metal_type,
        design_name: it.design_name, purity: it.purity, gross_weight: it.gross_weight,
        stone_weight: it.stone_weight, weight_bw: it.weight_bw,
        total_weight_av: it.total_weight_av, size: it.size, rate: it.rate,
        making_charges: it.making_charges, tax_amt: it.tax_amt,
        total_price: it.total_price, remarks: it.remarks,
      })),
    };

    try {
      setSaving(true);
      await axios.post(`${baseURL}/save-loan-details`, payload);
      await Swal.fire("Saved", "Temporary loan added successfully", "success");
      navigate("/temporaryloantable");
    } catch (error) {
      Swal.fire(
        "Error",
        error.response?.data?.message || "Error saving temporary loan",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="main-container">
      <Container className="sales-form-container-orders">
        <Form>
          <div className="sales-form">
            <div className="sales-form-left" style={{ flex: "1 1 auto", minWidth: 0 }}>
              <CustomerDetails
                formData={formData}
                setFormData={setFormData}
                handleCustomerChange={handleCustomerChange}
                handleAddCustomer={handleAddCustomer}
                customers={customers}
                workers={workers}
                customerImage={customerImage}
                setCustomerImage={setCustomerImage}
              />
            </div>

            {/* Loan details */}
            <div
              className="sales-form-right"
              style={{ flex: "0 0 420px", width: "420px", maxWidth: "100%" }}
            >
              <Col className="sales-form-section">
                <Row>
                  <Col xs={12} md={6}>
                    <InputField label="Loan No." name="loan_number"
                      value={info.loan_number || ""} readOnly />
                  </Col>
                  <Col xs={12} md={6}>
                    <InputField label="Date" name="date" type="date" value={info.date}
                      onChange={setInfoField("date")} max={today()} />
                  </Col>
                </Row>
                <Row>
                  <Col xs={12} md={6}>
                    <InputField label="Return Date" name="return_date" type="date"
                      value={info.return_date} onChange={setInfoField("return_date")} />
                  </Col>
                  <Col xs={12} md={6}>
                    <InputField label="Occasion" name="occasion" value={info.occasion}
                      onChange={setInfoField("occasion")} placeholder="Marriage, Festival" />
                  </Col>
                </Row>
                <Row>
                  <Col xs={12}>
                    <InputField label="Remarks" name="remarks" value={info.remarks}
                      onChange={setInfoField("remarks")} />
                  </Col>
                </Row>
              </Col>
            </div>
          </div>

          <div className="sales-form-section" style={{ marginTop: "-20px" }}>
            <ProductDetails
              {...productHandlers}
              clearImage={clearImage}
              handleAdd={handleAdd}
              handleUpdate={handleUpdate}
              isEditing={editIndex !== null}
            />
          </div>

          <div className="sales-form-section">
            <ProductTable orderDetails={items} onEdit={handleEdit} onDelete={handleDelete} />
          </div>

          {/* Only Total Price */}
          <div className="sales-form2">
            <div className="sales-form-fourth" style={{ marginLeft: "auto" }}>
              <Col className="sales-form-section">
                <Row className="align-items-center">
                  <Col xs={12} md={6}><h6 className="mb-0">Total Price</h6></Col>
                  <Col xs={12} md={6}>
                    <h5 className="mb-0" style={{ color: "#a36e29" }}>
                      ₹ {totalPrice.toFixed(2)}
                    </h5>
                  </Col>
                </Row>
                <Row className="mt-3">
                  <Col>
                    <Button
                      type="button"
                      onClick={handleSave}
                      disabled={saving}
                      style={{
                        backgroundColor: "#a36e29",
                        borderColor: "#a36e29",
                        fontSize: "14px",
                        padding: "4px 12px",
                      }}
                    >
                      {saving ? "Saving..." : "Save"}
                    </Button>{" "}
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => navigate(-1)}
                      style={{ fontSize: "14px", padding: "4px 12px" }}
                    >
                      Cancel
                    </Button>
                  </Col>
                </Row>
              </Col>
            </div>
          </div>
        </Form>
      </Container>
    </div>
  );
};

export default TemporaryLoanForm;