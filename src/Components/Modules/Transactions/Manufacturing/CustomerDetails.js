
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
  customers = [],
  customerImage,
  setCustomerImage,
  nameLabel = "Customer Name",
}) => {
  const location = useLocation();

  const isWorker = nameLabel === "Worker Name";

  // Automatically select the existing worker when editing.
  useEffect(() => {
    if (!customers.length) return;

    const mobile = location.state?.mobile || formData.mobile;
    const customerId =
      location.state?.manufacturingData?.uniqueData?.customer_id ||
      location.state?.orderDetails?.customer_id ||
      formData.customer_id;

    let existing = null;

    if (customerId) {
      existing = customers.find(
        (customer) =>
          String(customer.account_id) === String(customerId)
      );
    }

    if (!existing && mobile) {
      existing = customers.find(
        (customer) =>
          String(customer.mobile || "").trim() === String(mobile).trim()
      );
    }

    if (existing) {
      handleCustomerChange(existing.account_id);
    }
  }, [
    customers,
    location.state,
  ]);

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

    if (setCustomerImage) {
      setCustomerImage("");
    }
  };

  const handleMobileChange = (e) => {
    const inputMobile = e.target.value;

    if (!inputMobile) {
      clearCustomerFields();
      return;
    }

    if (!/^\d{10}$/.test(inputMobile)) {
      setFormData((prev) => ({
        ...prev,
        mobile: inputMobile,
      }));
      return;
    }

    const existing = customers.find(
      (customer) =>
        String(customer.mobile || "").trim() === inputMobile.trim()
    );

    if (existing) {
      handleCustomerChange(existing.account_id);
    } else {
      setFormData((prev) => ({
        ...prev,
        mobile: inputMobile,
        customer_id: "",
      }));
    }
  };

  const handleNameChange = (e) => {
    const inputName = (e.target.value || "").toUpperCase();

    if (!inputName) {
      clearCustomerFields();
      return;
    }

    const existing = customers.find(
      (customer) =>
        (customer.account_name || "").trim().toUpperCase() ===
        inputName.trim()
    );

    if (existing) {
      handleCustomerChange(existing.account_id);
    } else {
      setFormData((prev) => ({
        ...prev,
        account_name: inputName,
      }));
    }
  };

  return (
    <Col className="sales-form-section">
      <Row>
        {/* Mobile */}
        <Col xs={12} md={3} className="d-flex align-items-center">
          <div style={{ flex: 1 }}>
            <InputField
              label="Mobile"
              name="mobile"
              type="select"
              value={formData.mobile || ""}
              onChange={handleMobileChange}
              onKeyDown={({ key, value }) => {
                if (key === "Enter") {
                  if (!/^\d{10}$/.test(value)) {
                    alert("Please enter a valid 10-digit mobile number.");
                    return;
                  }

                  const exists = customers.some(
                    (customer) => customer.mobile === value
                  );

                  if (!exists) {
                    handleAddCustomer(value);
                  }
                }
              }}
              options={customers
                .filter((customer) => customer.mobile)
                .map((customer) => ({
                  value: customer.mobile,
                  label: customer.mobile,
                }))}
              allowCustomInput
            />
          </div>

          <AiOutlinePlus
            size={20}
            color="black"
            onClick={() => {
              if (/^\d{10}$/.test(formData.mobile || "")) {
                handleAddCustomer(formData.mobile);
              } else {
                alert("Please enter a valid 10-digit mobile number.");
              }
            }}
            style={{
              marginLeft: "10px",
              cursor: "pointer",
              marginBottom: "20px",
            }}
          />
        </Col>

        {/* Worker Name: automatically populated, no dropdown */}
        <Col xs={12} md={3}>
          {isWorker ? (
            <InputField
              label="Worker Name"
              name="account_name"
              type="text"
              value={formData.account_name || ""}
              readOnly
            />
          ) : (
            <InputField
              label={nameLabel}
              name="account_name"
              type="select"
              value={(formData.account_name || "").toUpperCase()}
              onChange={handleNameChange}
              options={customers.map((customer) => ({
                value: (customer.account_name || "").toUpperCase(),
                label: (customer.account_name || "").toUpperCase(),
              }))}
              allowCustomInput
            />
          )}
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
