import React, { useEffect } from "react";
import { Col, Row } from "react-bootstrap";
import InputField from "./../../Transactions/SalesForm/InputfieldSales";
import { AiOutlinePlus } from "react-icons/ai";
import { useLocation } from "react-router-dom";
import baseURL from "../../../../Url/NodeBaseURL";

const CustomerDetails = ({
  formData,
  setFormData,
  handleCustomerChange,
  handleAddCustomer,
  customers,
  customerImage,
  setCustomerImage,
  nameLabel = "Customer Name", // pass "Worker Name" from the Manufacturing form
}) => {
  const location = useLocation();

  // Update formData.mobile if mobile is passed via location.state
  useEffect(() => {
    if (location.state?.mobile) {
      console.log("Received Mobile from navigation:", location.state.mobile);
      const customer = customers.find(
        (cust) => cust.mobile === location.state.mobile
      );
      if (customer) {
        handleCustomerChange(customer.account_id); // Use account_id to update formData
      }
    }
  }, [location.state, customers]);

  const clearCustomerFields = () => {
    setFormData((prev) => ({
      ...prev,
      customer_id: "",
      account_name: "",
      mobile: "",
      email: "",
      address1: "",
      address2: "",
      city: "",
      pincode: "",
      state: "",
      state_code: "",
      aadhar_card: "",
      gst_in: "",
      pan_card: "",
    }));
    setCustomerImage("");
  };

  return (
    <Col className="sales-form-section">
      <Row>
        {/* ---------- Mobile ---------- */}
        <Col xs={12} md={3} className="d-flex align-items-center">
          <div style={{ flex: 1 }}>
            <InputField
              label="Mobile"
              name="mobile"
              type="select"
              value={formData.mobile || ""}
              onChange={(e) => {
                const inputMobile = e.target.value;
                if (!inputMobile) {
                  clearCustomerFields();
                  return;
                }

                const isValidMobile = /^\d{10}$/.test(inputMobile);
                if (!isValidMobile) {
                  alert("Please enter a valid 10-digit mobile number.");
                  return;
                }

                setFormData((prev) => ({ ...prev, mobile: inputMobile }));

                const existing = customers.find((c) => c.mobile === inputMobile);
                if (existing) {
                  handleCustomerChange(existing.account_id);
                }
              }}
              onKeyDown={({ key, value }) => {
                if (key === "Enter") {
                  const isValidMobile = /^\d{10}$/.test(value);
                  const exists = customers.some((c) => c.mobile === value);
                  if (isValidMobile && !exists) {
                    handleAddCustomer(value);
                  }
                }
              }}
              options={customers
                .filter((c) => c.mobile)
                .map((c) => ({ value: c.mobile, label: c.mobile }))}
              allowCustomInput
            />
          </div>
          <AiOutlinePlus
            size={20}
            color="black"
            onClick={() => {
              console.log("Mobile passed to handleAddCustomer:", formData.mobile);
              handleAddCustomer(formData.mobile);
            }}
            style={{
              marginLeft: "10px",
              cursor: "pointer",
              marginBottom: "20px",
            }}
          />
        </Col>

        {/* ---------- Name (Customer / Worker) ---------- */}
        <Col xs={12} md={3}>
          <InputField
            label={nameLabel}
            name="account_name"
            type="select"
            value={(formData.account_name || "").toUpperCase()}
            onChange={(e) => {
              const inputName = (e.target.value || "").toUpperCase();

              if (!inputName) {
                clearCustomerFields();
                return;
              }

              setFormData((prev) => ({ ...prev, account_name: inputName }));

              const existing = customers.find(
                (c) => (c.account_name || "").trim().toUpperCase() === inputName.trim()
              );
              if (existing) {
                handleCustomerChange(existing.account_id);
              }
            }}
            options={customers.map((c) => ({
              value: (c.account_name || "").toUpperCase(),
              label: (c.account_name || "").toUpperCase(),
            }))}
            allowCustomInput
          />
        </Col>

        <Col xs={12} md={2}>
          <InputField
            label="Email:"
            name="email"
            type="email"
            value={formData.email || ""}
            readOnly
          />
        </Col>
        <Col xs={12} md={2}>
          <InputField
            label="Address1:"
            name="address1"
            value={formData.address1 || ""}
            readOnly
          />
        </Col>
        <Col xs={12} md={1}>
          <InputField
            label="City"
            name="city"
            value={formData.city || ""}
            readOnly
          />
        </Col>
        <Col xs={12} md={1}>
          <InputField
            label="PIN"
            name="pincode"
            value={formData.pincode || ""}
            readOnly
          />
        </Col>
        <Col xs={12} md={2}>
          <InputField
            label="State:"
            name="state"
            value={formData.state || ""}
            readOnly
          />
        </Col>
        <Col xs={12} md={2}>
          <InputField
            label="State Code:"
            name="state_code"
            value={formData.state_code || ""}
            readOnly
          />
        </Col>
        <Col xs={12} md={2}>
          <InputField
            label="Aadhar"
            name="aadhar_card"
            value={formData.aadhar_card || ""}
            readOnly
          />
        </Col>
        <Col xs={12} md={2}>
          <InputField
            label="GSTIN"
            name="gst_in"
            value={formData.gst_in || ""}
            readOnly
          />
        </Col>
        <Col xs={12} md={2}>
          <InputField
            label="PAN"
            name="pan_card"
            value={formData.pan_card || ""}
            readOnly
          />
        </Col>

        {customerImage && (
          <Col xs={12} md={2}>
            <div style={{ width: "50px", height: "50px" }}>
              <img
                src={`${baseURL}/uploads/${customerImage}`}
                alt={nameLabel}
                style={{
                  width: "100%",
                  height: "80%",
                  marginBottom: "0px",
                  objectFit: "cover",
                  borderRadius: "8px",
                  border: "1px solid #ccc",
                }}
              />
            </div>
          </Col>
        )}
      </Row>
    </Col>
  );
};

export default CustomerDetails;