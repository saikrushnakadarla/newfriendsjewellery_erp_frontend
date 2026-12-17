import React from "react";
import { Col, Row } from "react-bootstrap";
import InputField from "../SalesForm/InputfieldSales";

const LoanInvoiceDetails = ({ info, setInfo }) => {
  const set = (name) => (e) => setInfo((prev) => ({ ...prev, [name]: e.target.value }));

  return (
    <Col className="sales-form-section">
      <Row>
        <Col xs={12} md={6}>
          <InputField label="Loan Number" name="loan_number" value={info.loan_number || ""} readOnly />
        </Col>
        <Col xs={12} md={6}>
          <InputField
            label="Date:" name="date" type="date" value={info.date}
            onChange={set("date")} max={new Date().toISOString().split("T")[0]}
          />
        </Col>
      </Row>
      <Row>
        <Col xs={12} md={6}>
          <InputField label="Return Date:" name="return_date" type="date"
            value={info.return_date} onChange={set("return_date")} />
        </Col>
        <Col xs={12} md={6}>
          <InputField label="Occasion" name="occasion" value={info.occasion}
            onChange={set("occasion")} placeholder="Marriage, Festival..." />
        </Col>
      </Row>
      <Row>
        <Col xs={12} md={6}>
          <InputField label="Order No. (optional)" name="order_number"
            value={info.order_number} onChange={set("order_number")} />
        </Col>
        <Col xs={12} md={6}>
          <InputField label="Remarks" name="remarks" value={info.remarks} onChange={set("remarks")} />
        </Col>
      </Row>
    </Col>
  );
};

export default LoanInvoiceDetails;