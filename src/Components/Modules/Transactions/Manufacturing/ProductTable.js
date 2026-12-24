import React from "react";
import { Table } from "react-bootstrap";
import { FaEdit, FaTrash } from "react-icons/fa";
import "./ProductTable.css";

const ProductTable = ({ orderDetails, onDelete, onEdit, isManufacturing = false }) => {
  const columns = isManufacturing
    ? [
        ["Category", "category"], ["Barcode", "code"], ["Item Name", "product_name"],
        ["Purity", "purity"], ["Gross Wt", "gross_weight"], ["Stone Wt", "stone_weight"],
        ["Net Wt", "weight_bw"], ["Order Item", "item_name"], ["Design", "design_name"],
        ["Est. Wt", "estimated_weight"], ["Qty", "qty"], ["Size", "size"],
        ["Delivery", "delivery_date"], ["Charges On", "mc_on"], ["Rate", "mc_per_gram"],
        ["Total", "total_price"], ["Remarks", "remarks"],
      ]
    : [
        ["Product Name", "product_name"], ["Metal", "metal_type"], ["Design Name", "design_name"],
        ["Purity", "purity"], ["Gr Wt", "gross_weight"], ["St Wt", "stone_weight"],
        ["St Pr", "stone_price"], ["VA%", "va_percent"], ["Total Wt", "total_weight_av"],
        ["Rate", "rate"], ["MC", "making_charges"], ["Discount", "disscount"],
        ["Tax Amt", "tax_amt"], ["Total Price", "total_price"],
      ];

  const totals = {
    gross_weight: 3, stone_weight: 3, weight_bw: 3,
    estimated_weight: 3, qty: 0, total_price: 2,
  };

  const sum = (key) =>
    orderDetails.reduce((s, item) => s + (parseFloat(item[key]) || 0), 0).toFixed(totals[key]);

  return (
    <div style={{ maxHeight: "200px", overflow: "auto", position: "relative" }}>
      <Table className="dataTable_headerCell2" bordered hover responsive>
        <thead style={{ position: "sticky", top: 0, background: "white", zIndex: 2 }}>
          <tr style={{ fontSize: "13px" }}>
            {columns.map(([title]) => <th key={title}>{title}</th>)}
            <th>Image</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody style={{ fontSize: "13px" }}>
          {orderDetails.length > 0 ? (
            orderDetails.map((detail, index) => (
              <tr key={index}>
                {columns.map(([title, key]) => <td key={title}>{detail[key]}</td>)}
                <td>
                  {detail.imagePreview ? (
                    <img src={detail.imagePreview} alt="Uploaded" style={{ width: "50px", height: "50px" }} />
                  ) : (
                    "No Image"
                  )}
                </td>
                <td>
                  <div style={{ display: "flex", alignItems: "center" }}>
                    <FaEdit onClick={() => onEdit(index)} style={{ cursor: "pointer", marginLeft: "10px", color: "blue" }} />
                    <FaTrash onClick={() => onDelete(index)} style={{ cursor: "pointer", marginLeft: "10px", color: "red" }} />
                  </div>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan="25" className="text-center">No data available</td>
            </tr>
          )}
        </tbody>
        {isManufacturing && orderDetails.length > 0 && (
          <tfoot style={{ fontSize: "13px", fontWeight: "bold" }}>
            <tr>
              {columns.map(([title, key], i) => (
                <td key={title}>{i === 0 ? "Total" : key in totals ? sum(key) : ""}</td>
              ))}
              <td />
              <td />
            </tr>
          </tfoot>
        )}
      </Table>
    </div>
  );
};

export default ProductTable;