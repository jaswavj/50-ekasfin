package com.billing.loan.dto;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

@Data
public class LoanDateReportData {
    private String fromDate;
    private String toDate;
    private Integer loanCount;
    private Double totalLoan;
    private Double totalCollectable;
    private Double totalPaid;
    private Double totalBalance;
    private List<TrackerLoanData> loans = new ArrayList<>();
}
