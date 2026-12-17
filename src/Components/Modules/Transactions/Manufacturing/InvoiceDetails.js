import React, { useEffect } from "react";
import { Col, Row } from "react-bootstrap";
import InputField from "./../../Transactions/SalesForm/InputfieldSales";
import { useLocation } from "react-router-dom";

// `label` defaults to "Invoice Number" so the Orders screen is unchanged.
// Manufacturing passes label="Manufacturing Number" (value comes from /lastManufacturingNumber -> MF001).
const InvoiceDetails = ({ formData, setFormData, label = "Invoice Number" }) => {
  const location = useLocation();

  // Default the date to today
  useEffect(() => {
    if (!formData.date) {
      setFormData((prev) => ({
        ...prev,
        date: new Date().toISOString().split("T")[0],
      }));
    }
  }, [formData, setFormData]);

  // Number passed through navigation state
  useEffect(() => {
    if (
      location.state?.order_number &&
      formData.order_number !== location.state.order_number
    ) {
      setFormData((prev) => ({
        ...prev,
        order_number: location.state.order_number,
      }));
    }
  }, [location.state, formData.order_number, setFormData]);

  return (
    <Col className="sales-form-section">
      <Row>
        <Col xs={12} md={12}>
          <InputField
            label="Date:"
            name="date"
            value={formData.date}
            type="date"
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                date: e.target.value,
              }))
            }
            max={new Date().toISOString().split("T")[0]}
          />
        </Col>
      </Row>
      <Row>
        <Col xs={12}>
          <InputField
            label={label}
            name="order_number"
            value={formData.order_number || ""}
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                order_number: e.target.value,
              }))
            }
          />
        </Col>
      </Row>
    </Col>
  );
};

export default InvoiceDetails;