// property-balance.model.ts

export interface PropertyBalanceFilter {
  allotteeCode: string;
  district: string;
  marketCommittee: string;
  propertyType: string;
  mandiCategory: string;
  mandi: string;
  plotNumber: string;
  dispatched: boolean;
  installmentPenalty: number;
  balanceDate: string;
}

export interface PropertyInfo {
  allotteeCode: string;
  agencyName: string;
  mandiName: string;
  nameOfAllottee: string;
  fatherOrHusbandName?: string;
  plotNo: string;
  address: string;
  sizeOfPlot: string;
  plotType: string;
  allotmentDate: string;
  // allotmentAmount: number;
  finalBidPrice: number;
  auctionDate: string;
}

export interface ReceiptDetail {
  receiptNo: string;
  receiptDate: string;
  draftChequeRtgsNo: string;
  draftChequeRtgsDate: string;
  paymentMode: string;
  bank: string;
  amount: number;
}

export interface InstallmentDetail {
  installmentNo: string;
  dueDate: string;
  dueAmount: number;
  interest: number;
  totalDueAmount: number;
}

export interface FutureInstallmentDetail {
  diaryNo: string;
  diaryDate: string;
  draftNo: string;
  draftDate: string;
  paymentMode: string;
  draftBank: string;
  dueAmount: number;
}

export interface InstallmentReceipt {
  receiptNo: string;
  receiptDate: string;
  draftNo: string;
  draftRtgsDate: string;
  paymentMode: string;
  draftRtgsBank: string;
  draftAmount: number;
}

export interface OtherAmountDetail {
  paymentType: string;
  receiptNo: string;
  receiptDate: string;
  draftNo: string;
  draftRtgsDate: string;
  paymentMode: string;
  draftRtgsBank: string;
  draftAmount: number;
}

export interface InterstAndPanalityDetail {
  installmentId: number;
  installmentNo: string;
  dueDate: string;
  installmentAmount: number;
  receiptDate: string;
  receivedAmount: number;
  delayDays: number;
  penalInterest: number;
  penaltyAmount: number;
  penaltyRateInPercent: number;
  totalPenaltyAmount: number;
  extraAmount: number;
}

export interface PropertyBalanceSummary {
  rebate: number;
  totalPaymentReceivedTillDate: number;
  totalBalanceFromSaleOfPlot: number;
  interestOnLateInstallments: number;
  penaltyOnLateInstallments: number;
  totalRecoverableAmount: number;
}

export interface PropertyBalanceCalculationSummary {
  amountReceived25Percnt: number;
  totalInstallmentDueAmount: number;
  totalReceivedAmountwithout25Percent: number;
  totalcalculatePenalInterest: number;
  totalPenalityAmount: number;
  totalPendingAmountInstallmentandPenality: number;
  totalPendingAmountwithPenalInterest: number;
}

export interface PropertyBalanceResponse {
  propertyInfo: PropertyInfo;
  penaltyOrderDate?: string;
  calculationSummaryResponses?: PropertyBalanceCalculationSummary;
  initialDeposits: ReceiptDetail[];
  dueInstallments: InstallmentDetail[];
  installmentReceipts: InstallmentReceipt[];
  futureInstallments: InstallmentDetail[];
  otherfutureInstallments?: FutureInstallmentDetail[];
  otherAmounts: OtherAmountDetail[];
  interestAndPenaltyDetails: InterstAndPanalityDetail[];
  summary: PropertyBalanceSummary;
}