import React, { useEffect } from "react";
import { Col, Row } from "react-bootstrap";
import Select from "react-select";
import InputField from "./../../Transactions/SalesForm/InputfieldSales";
import { AiOutlinePlus } from "react-icons/ai";
import { useLocation } from "react-router-dom";
import baseURL from "../../../../Url/NodeBaseURL";

// Same look as the other select fields on this form.
const workerSelectStyles = {
  control: (provided, state) => ({
    ...provided,
    borderColor: "#A26D2B",
    boxShadow: state.isFocused ? "0 0 0 1px #A26D2B" : "none",
    "&:hover": { borderColor: "#A26D2B" },
    minHeight: "35px",
    height: "35px",
    fontSize: "12px",
  }),
  valueContainer: (provided) => ({
    ...provided,
    padding: "0 8px",
    height: "38px",
  }),
  input: (provided) => ({ ...provided, margin: "0px" }),
  indicatorsContainer: (provided) => ({ ...provided, height: "38px" }),
  menu: (provided) => ({ ...provided, zIndex: 9999, fontSize: "12px" }),
  menuPortal: (base) => ({ ...base, zIndex: 9999 }),
};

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
        (customer) => String(customer.account_id) === String(customerId)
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customers, location.state]);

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

  // Mobile selected / typed -> fills Worker Name (and all other details)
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

  // Customer name (non-worker screens) - unchanged behaviour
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

  // ---- Mobile options: "9874835433 - KAMAL" (searchable by name too) ----
  const mobileOptions = customers
    .filter((customer) => customer.mobile)
    .map((customer) => ({
      value: customer.mobile,
      label: isWorker
        ? `${customer.mobile} - ${(customer.account_name || "").toUpperCase()}`
        : customer.mobile,
    }));

  // ---- Customer name options (non-worker) ----
  const nameOptions = customers.map((customer) => ({
    value: (customer.account_name || "").toUpperCase(),
    label: (customer.account_name || "").toUpperCase(),
  }));
  const currentName = (formData.account_name || "").toUpperCase();

  // ---- Worker dropdown (own react-select, value = account_id) ----
  const workerOptions = customers.map((c) => ({
    value: c.account_id,
    name: (c.account_name || "").toUpperCase(),
    mobile: c.mobile || "",
    label: `${(c.account_name || "").toUpperCase()}${c.mobile ? " - " + c.mobile : ""}`,
  }));

  const selectedWorker =
    customers.find(
      (c) =>
        formData.customer_id &&
        String(c.account_id) === String(formData.customer_id)
    ) ||
    customers.find(
      (c) =>
        currentName && (c.account_name || "").trim().toUpperCase() === currentName
    ) ||
    customers.find(
      (c) =>
        formData.mobile &&
        String(c.mobile || "").trim() === String(formData.mobile).trim()
    );

  const workerValue = selectedWorker
    ? workerOptions.find(
        (o) => String(o.value) === String(selectedWorker.account_id)
      ) || null
    : currentName
    ? { value: "__current", name: currentName, mobile: "", label: currentName }
    : null;

  const handleWorkerSelect = (option) => {
    if (!option) {
      clearCustomerFields();
      return;
    }
    if (option.value === "__current") return;
    // fills Mobile + every other customer field
    handleCustomerChange(option.value);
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
              options={mobileOptions}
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

        {/* Worker Name dropdown: selecting a name fills the Mobile (and the rest) */}
        <Col xs={12} md={3}>
          {isWorker ? (
            <div className="input-field-container-sales">
              <div className="select-container-sales">
                <label className="floating-label-sales">Worker Name</label>
                <Select
                  name="account_name"
                  options={workerOptions}
                  value={workerValue}
                  onChange={handleWorkerSelect}
                  placeholder="Select Worker"
                  noOptionsMessage={() => "No workers found"}
                  isClearable
                  isSearchable
                  styles={workerSelectStyles}
                  menuPortalTarget={document.body}
                  // search by worker name OR mobile number
                  filterOption={(option, input) => {
                    const q = (input || "").toLowerCase();
                    return (
                      option.data.name.toLowerCase().includes(q) ||
                      String(option.data.mobile).includes(q)
                    );
                  }}
                  // menu shows "NAME - mobile", the box shows only the name
                  formatOptionLabel={(option, { context }) =>
                    context === "value" ? option.name : option.label
                  }
                />
              </div>
            </div>
          ) : (
            <InputField
              label={nameLabel}
              name="account_name"
              type="select"
              value={currentName}
              onChange={handleNameChange}
              options={nameOptions}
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