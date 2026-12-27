package com.billing.loan.dto;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

@Data
public class BorrowerReportData {
    private Long borrowerId;
    private String name;
    private String phone;
    private String address;
    private String idType;
    private String idNo;
    private Integer loanCount;
    private Integer openCount;
    private Double totalLoan;
    private Double totalCollectable;
    private Double totalPaid;
    private Double totalBalance;
    private Double totalSaving;
    private List<BorrowerLoanDetail> loans = new ArrayList<>();
}
