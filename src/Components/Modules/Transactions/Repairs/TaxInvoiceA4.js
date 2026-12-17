import React from "react";
import {
  Page,
  Text,
  View,
  Document,
  StyleSheet,
  Image,
} from "@react-pdf/renderer";
import { toWords } from "number-to-words";
import logo1 from "../../../../Navbar/Company_logo.png";

const styles = StyleSheet.create({
  page: {
    paddingTop: 20,
    paddingBottom: 25,
    paddingHorizontal: 28,
    fontSize: 9,
    fontFamily: "Times-Roman",
    color: "#000",
  },

  // Logo gets its own independent row.
  logoContainer: {
    width: "100%",
    height: 62,
    alignItems: "center",
    justifyContent: "center",
  },

  logo: {
    width: 155,
    height: 55,
    objectFit: "contain",
  },

  // Main header
  headerRow: {
    flexDirection: "row",
    width: "100%",
    alignItems: "flex-start",
    borderBottomWidth: 1,
    borderBottomColor: "#000",
    paddingBottom: 9,
  },

  customerColumn: {
    width: "27%",
    paddingRight: 7,
    paddingTop: 5,
  },

  companyColumn: {
    width: "46%",
    paddingHorizontal: 5,
    alignItems: "center",
    textAlign: "center",
  },

  invoiceColumn: {
    width: "27%",
    paddingLeft: 7,
    paddingTop: 2,
  },

  companyName: {
    fontFamily: "Times-Bold",
    fontSize: 11,
    textAlign: "center",
    marginBottom: 7,
  },

  companyAddress: {
    fontSize: 8,
    lineHeight: 1.35,
    textAlign: "center",
    marginBottom: 3,
  },

  companyCIN: {
    fontSize: 8,
    textAlign: "center",
    marginTop: 3,
  },

  sectionHeading: {
    fontFamily: "Times-Bold",
    fontSize: 9,
    marginBottom: 7,
  },

  customerText: {
    fontFamily: "Times-Bold",
    fontSize: 8.5,
    marginBottom: 5,
    lineHeight: 1.25,
  },

  invoiceTitle: {
    fontFamily: "Times-Bold",
    fontSize: 13,
    textAlign: "center",
    marginBottom: 12,
  },

  invoiceInfoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 7,
  },

  invoiceLabel: {
    fontFamily: "Times-Bold",
    fontSize: 8,
  },

  invoiceValue: {
    fontFamily: "Times-Bold",
    fontSize: 8,
    textAlign: "right",
  },

  contactRow: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: "#000",
  },

  contactText: {
    fontSize: 9,
    textAlign: "center",
  },

  // Invoice table outer box
  invoiceBox: {
    width: "100%",
    minHeight: 455,
    borderWidth: 1,
    borderColor: "#000",
    marginTop: 8,
    paddingBottom: 10,
  },

  table: {
    width: "100%",
  },

  tableRow: {
    flexDirection: "row",
    width: "100%",
    minHeight: 27,
    borderBottomWidth: 1,
    borderBottomColor: "#000",
    alignItems: "stretch",
  },

  tableHeader: {
    backgroundColor: "#f2f2f2",
    minHeight: 28,
  },

  tableCell: {
    paddingVertical: 6,
    paddingHorizontal: 3,
    justifyContent: "center",
    textAlign: "center",
    fontSize: 8,
    borderRightWidth: 1,
    borderRightColor: "#000",
  },

  tableCellLast: {
    borderRightWidth: 0,
  },

  cellSI: { width: "6%" },
  cellCategory: { width: "18%" },
  cellItem: { width: "18%" },
  cellMetal: { width: "14%" },
  cellPurity: { width: "13%" },
  cellWeight: { width: "16%" },
  cellTotal: { width: "15%" },

  headerText: {
    fontFamily: "Times-Bold",
    fontSize: 8,
  },

  amountSection: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    paddingTop: 15,
  },

  paymentDetails: {
    width: "55%",
  },

  paymentText: {
    fontFamily: "Times-Bold",
    fontSize: 9,
    marginBottom: 5,
  },

  totalSection: {
    width: "40%",
    alignItems: "flex-end",
  },

  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    marginBottom: 5,
  },

  totalText: {
    fontFamily: "Times-Bold",
    fontSize: 9,
  },

  wordsContainer: {
    width: "100%",
    alignItems: "center",
    paddingHorizontal: 10,
    marginTop: 12,
  },

  wordsText: {
    fontFamily: "Times-Bold",
    fontSize: 9,
    textAlign: "center",
  },

  signatureRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    marginTop: 30,
    paddingHorizontal: 10,
  },

  signatureText: {
    fontFamily: "Times-Bold",
    fontSize: 9,
  },
});

const TaxINVoiceReceipt = ({ repairDetails = {} }) => {
  const isWorkerCopy =
    repairDetails?.invoice_type === "Worker Copy";

  const currentTime = new Date().toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const formatDate = (dateString) => {
    if (!dateString) return "";

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) return "";

    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();

    return `${day}-${month}-${year}`;
  };

  const amount = Number(repairDetails.net_bill_amount || 0);

  const netBillValueInWords = toWords(
    Math.round(amount)
  ).replace(/(^\w|\s\w)/g, (m) => m.toUpperCase());

  const cash = Number(repairDetails.cash_amount || 0);
  const card = Number(repairDetails.card_amt || 0);
  const cheque = Number(repairDetails.chq_amt || 0);
  const online = Number(repairDetails.online_amt || 0);

  const balance = amount - (cash + card + cheque + online);

  const customerName =
    repairDetails.account_name ||
    repairDetails.customer_name ||
    "";

  const mobile =
    repairDetails.mobile ||
    repairDetails.customer_mobile ||
    "";

  return (
    <Document>
      <Page size="A4" style={styles.page}>

        {/* 1. LOGO - SEPARATE TOP SECTION */}
        <View style={styles.logoContainer}>
          <Image
            src={logo1}
            style={styles.logo}
          />
        </View>

        {/* 2. CUSTOMER / COMPANY / INVOICE HEADER */}
        <View style={styles.headerRow}>

          {/* CUSTOMER OR WORKER DETAILS */}
          <View style={styles.customerColumn}>
            <Text style={styles.sectionHeading}>
              {isWorkerCopy
                ? "WORKER DETAILS:"
                : "CUSTOMER DETAILS:"}
            </Text>

            <Text style={styles.customerText}>
              {customerName}
            </Text>

            <Text style={styles.customerText}>
              {repairDetails.address1 ||
                repairDetails.address ||
                repairDetails.city ||
                ""}
            </Text>

            <Text style={styles.customerText}>
              MOBILE: {mobile}
            </Text>

            <Text style={styles.customerText}>
              PAN NO: {repairDetails.pan_card || ""}
            </Text>
          </View>

          {/* COMPANY DETAILS */}
          <View style={styles.companyColumn}>
            <Text style={styles.companyName}>
              SADASHRI VENTURES PRIVATE LIMITED
            </Text>

            <Text style={styles.companyAddress}>
              Flat No: 1323/1324, 16th B Cross Housing
            </Text>

            <Text style={styles.companyAddress}>
              Board Colony EWS 3rd Phase, Yelahanka New Town,
            </Text>

            <Text style={styles.companyAddress}>
              Bengaluru Urban, Karnataka - 560064.
            </Text>

            <Text style={styles.companyCIN}>
              CIN: U46498KA2024PTC185784
            </Text>

            <View
              style={{
                width: "100%",
                borderTopWidth: 1,
                borderTopColor: "#000",
                marginTop: 6,
                paddingTop: 5,
              }}
            >
              <Text style={styles.headerText}>
                BRANCH:
              </Text>

              <Text style={styles.companyAddress}>
                Shop No. 1 No.2063, Dairy Circle,
              </Text>

              <Text style={styles.companyAddress}>
                Asha Arcade, 16th B Cross Rd,
              </Text>

              <Text style={styles.companyAddress}>
                Yelahanka New Town, Bangalore - 064
              </Text>
            </View>
          </View>

          {/* INVOICE DETAILS */}
          <View style={styles.invoiceColumn}>
            <Text style={styles.invoiceTitle}>
              TAX INVOICE
            </Text>

            <View style={styles.invoiceInfoRow}>
              <Text style={styles.invoiceLabel}>
                BILL NO:
              </Text>
              <Text style={styles.invoiceValue}>
                {repairDetails.invoice_number || ""}
              </Text>
            </View>

            <View style={styles.invoiceInfoRow}>
              <Text style={styles.invoiceLabel}>
                DATE:
              </Text>
              <Text style={styles.invoiceValue}>
                {formatDate(repairDetails.date)}
              </Text>
            </View>

            <View style={styles.invoiceInfoRow}>
              <Text style={styles.invoiceLabel}>
                TIME:
              </Text>
              <Text style={styles.invoiceValue}>
                {currentTime}
              </Text>
            </View>

            <View style={styles.invoiceInfoRow}>
              <Text style={styles.invoiceLabel}>
                STAFF:
              </Text>
              <Text style={styles.invoiceValue}>
                Sadashri Jewels
              </Text>
            </View>

            <View style={styles.invoiceInfoRow}>
              <Text style={styles.invoiceLabel}>
                GSTIN:
              </Text>
              <Text style={styles.invoiceValue}>
                29ABMCS9253K1ZG
              </Text>
            </View>
          </View>
        </View>

        {/* 3. CONTACT DETAILS */}
        <View style={styles.contactRow}>
          <Text style={styles.contactText}>
            Mob: 9964644424 | EMAIL: sadashri.Yel@gmail.com
          </Text>
        </View>

        {/* 4. INVOICE TABLE AND PAYMENT DETAILS */}
        <View style={styles.invoiceBox}>

          {/* TABLE HEADER */}
          <View style={[styles.table, { marginTop: 0 }]}>
            <View style={[styles.tableRow, styles.tableHeader]}>

              <View style={[styles.tableCell, styles.cellSI]}>
                <Text style={styles.headerText}>SI</Text>
              </View>

              <View style={[styles.tableCell, styles.cellCategory]}>
                <Text style={styles.headerText}>Category</Text>
              </View>

              <View style={[styles.tableCell, styles.cellItem]}>
                <Text style={styles.headerText}>Item</Text>
              </View>

              <View style={[styles.tableCell, styles.cellMetal]}>
                <Text style={styles.headerText}>MetalType</Text>
              </View>

              <View style={[styles.tableCell, styles.cellPurity]}>
                <Text style={styles.headerText}>Purity</Text>
              </View>

              <View style={[styles.tableCell, styles.cellWeight]}>
                <Text style={styles.headerText}>
                  Gross.Wt
                </Text>
                <Text style={{ fontSize: 7 }}>
                  In Gms
                </Text>
              </View>

              <View
                style={[
                  styles.tableCell,
                  styles.cellTotal,
                  styles.tableCellLast,
                ]}
              >
                <Text style={styles.headerText}>Total</Text>
              </View>

            </View>

            {/* TABLE DATA */}
            <View style={styles.tableRow}>

              <View style={[styles.tableCell, styles.cellSI]}>
                <Text>1</Text>
              </View>

              <View style={[styles.tableCell, styles.cellCategory]}>
                <Text>{repairDetails.category || ""}</Text>
              </View>

              <View style={[styles.tableCell, styles.cellItem]}>
                <Text>{repairDetails.product_name || "N/A"}</Text>
              </View>

              <View style={[styles.tableCell, styles.cellMetal]}>
                <Text>{repairDetails.metal_type || "0"}</Text>
              </View>

              <View style={[styles.tableCell, styles.cellPurity]}>
                <Text>{repairDetails.purity || "0.00"}</Text>
              </View>

              <View style={[styles.tableCell, styles.cellWeight]}>
                <Text>
                  {Number(repairDetails.gross_weight || 0).toFixed(3)}
                </Text>
              </View>

              <View
                style={[
                  styles.tableCell,
                  styles.cellTotal,
                  styles.tableCellLast,
                ]}
              >
                <Text>{amount.toFixed(2)}</Text>
              </View>

            </View>
          </View>

          {/* TOTAL AMOUNT AND PAYMENT DETAILS */}
          <View style={styles.amountSection}>

            <View style={styles.paymentDetails}>
              <Text style={styles.paymentText}>
                Cash Recd: {cash.toFixed(2)}
              </Text>

              <Text style={styles.paymentText}>
                Card Recd: {card.toFixed(2)}
              </Text>

              <Text style={styles.paymentText}>
                Cheque Recd: {cheque.toFixed(2)}
              </Text>

              <Text style={styles.paymentText}>
                NEFT Recd: {online.toFixed(2)} #: Bank:
              </Text>

              <Text style={styles.paymentText}>
                Balance Amount: {balance.toFixed(2)}
              </Text>
            </View>

            <View style={styles.totalSection}>
              <View style={styles.totalRow}>
                <Text style={styles.totalText}>
                  Total Amount:
                </Text>

                <Text style={styles.totalText}>
                  {amount.toFixed(2)}
                </Text>
              </View>
            </View>

          </View>

          {/* AMOUNT IN WORDS */}
          <View style={styles.wordsContainer}>
            <Text style={styles.wordsText}>
              (Rupees {netBillValueInWords} Only)
            </Text>
          </View>

          {/* SIGNATURES */}
          <View style={styles.signatureRow}>

            <View>
              <Text style={styles.signatureText}>
                {isWorkerCopy ? "For Worker" : "For Customer"}
              </Text>
            </View>

            <View>
              <Text style={styles.signatureText}>
                For SADASHRI VENTURES PRIVATE LIMITED
              </Text>
            </View>

          </View>

        </View>
      </Page>
    </Document>
  );
};

export default TaxINVoiceReceipt;