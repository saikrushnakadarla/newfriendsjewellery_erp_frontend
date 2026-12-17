import React, { useState } from "react";
import { Form, Row, Col, Button } from "react-bootstrap";
import axios from "axios";

// FIX: single place that calculates amount
const calcAmount = (d) => {
  const qty = parseFloat(d.qty) || 0;
  const weight = parseFloat(d.weight) || 0;
  const rate = parseFloat(d.rate) || 0;
  if (d.rate_type === "Rate per Qty") return qty * rate;
  if (d.rate_type === "Rate for Weight") return weight * rate;
  return 0;
};

const EditRepairForm = ({ repairData, baseURL, onClose, refreshData }) => {
  const [formData, setFormData] = useState({ ...repairData });
  const [saving, setSaving] = useState(false);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const next = { ...prev, [name]: value };
      next.amount = calcAmount(next);
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!formData.id) {
      alert("Error: Missing ID for update.");
      return;
    }

    setSaving(true);
    try {
      // FIX: send only the editable fields, as clean numbers
      await axios.put(`${baseURL}/assigned-repairdetails/${formData.id}`, {
        item_name: formData.item_name,
        purity: formData.purity,
        qty: parseFloat(formData.qty) || 0,
        weight: parseFloat(formData.weight) || 0,
        rate_type: formData.rate_type,
        rate: parseFloat(formData.rate) || 0,
        amount: calcAmount(formData),
      });

      // FIX: wait for the parent to reload from the DB BEFORE closing
      await refreshData();
      alert("Updated Successfully!");
      onClose();
    } catch (error) {
      console.error("Error updating repair details:", error);
      alert(
        error.response?.data?.error ||
          "An error occurred while updating. Please check your network or API."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Form onSubmit={handleSubmit}>
      <Row>
        <Col md={6}>
          <Form.Group controlId="edit_item_name">
            <Form.Label><b>Item Name</b></Form.Label>
            <Form.Control type="text" name="item_name" value={formData.item_name ?? ""} onChange={handleInputChange} />
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group controlId="edit_purity">
            <Form.Label><b>Purity</b></Form.Label>
            <Form.Control type="text" name="purity" value={formData.purity ?? ""} onChange={handleInputChange} />
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group controlId="edit_qty">
            <Form.Label><b>Quantity</b></Form.Label>
            <Form.Control type="number" step="any" name="qty" value={formData.qty ?? ""} onChange={handleInputChange} />
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group controlId="edit_weight">
            <Form.Label><b>Weight</b></Form.Label>
            <Form.Control type="number" step="any" name="weight" value={formData.weight ?? ""} onChange={handleInputChange} />
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group controlId="edit_rate_type">
            <Form.Label><b>Rate Type</b></Form.Label>
            <Form.Select name="rate_type" value={formData.rate_type || ""} onChange={handleInputChange}>
              <option value="" disabled>Select</option>
              <option value="Rate per Qty">Rate per Qty</option>
              <option value="Rate for Weight">Rate for Weight</option>
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group controlId="edit_rate">
            <Form.Label><b>Rate</b></Form.Label>
            <Form.Control type="number" step="any" name="rate" value={formData.rate ?? ""} onChange={handleInputChange} />
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group controlId="edit_amount">
            <Form.Label><b>Amount</b></Form.Label>
            <Form.Control type="number" name="amount" value={formData.amount ?? ""} readOnly />
          </Form.Group>
        </Col>
      </Row>
      <div className="text-end mt-3">
        <Button variant="secondary" onClick={onClose} className="me-2" disabled={saving}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={saving}
          style={{ backgroundColor: "rgb(163, 110, 41)", borderColor: "rgb(163, 110, 41)" }}
        >
          {saving ? "Updating..." : "Update"}
        </Button>
      </div>
    </Form>
  );
};

export default EditRepairForm;