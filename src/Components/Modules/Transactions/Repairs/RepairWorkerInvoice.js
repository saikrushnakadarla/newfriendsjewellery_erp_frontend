import React from "react";
import InvoicePDFLayout from "./TaxInvoiceA4"; // the SAME layout used for the customer invoice

/**
 * Worker copy of the repair invoice.
 * Renders the exact same layout as the customer invoice, but the party
 * (name / mobile / address / email / GST) is the WORKER instead of the customer,
 * and the heading reads "WORKER DETAILS" (driven by invoice_type = "Worker Copy").
 *
 * props:
 *   invoice - the invoice object returned by /get-repair-invoice/:repair_no (same one the customer copy uses)
 *   repair  - the repair row
 *   worker  - worker account row (account_name, mobile, address1 ...)
 *   items   - assigned repair details (also passed along as `assignedItems`)
 */
const RepairWorkerInvoice = ({ invoice = {}, repair = {}, worker = {}, items = [] }) => {
  const name = worker.account_name || repair.worker_name || invoice.account_name;
  const mobile = worker.mobile || repair.worker_mobile || invoice.mobile;
  const address = worker.address1 || worker.address || "";

  const workerInvoice = {
    ...invoice,
    // party details -> worker
    account_name: name,
    customer_name: name,
    mobile,
    customer_mobile: mobile,
    address1: address,
    address,
    email: worker.email || "",
    gst_in: worker.gst_in || "",
    // don't leak the customer's own details onto the worker copy
    city: worker.city || "",
    pan_card: worker.pan_card || "",
    customerImage: "",
    // marks this as the worker copy (TaxInvoiceA4 switches headings on this)
    invoice_type: "Worker Copy",
    assignedItems: items,
  };

  return <InvoicePDFLayout repairDetails={workerInvoice} />;
};

export default RepairWorkerInvoice;