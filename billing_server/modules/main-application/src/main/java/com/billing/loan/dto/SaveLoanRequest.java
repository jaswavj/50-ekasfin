package com.billing.loan.dto;

import lombok.Data;

@Data
public class SaveLoanRequest {
    private Long borrowerId;
    private String name;
    private String phone;
    private String address;
    private String idType;
    private String idNo;
    private String nomineeName;
    private String nomineePhone;
    private String nomineeRelation;
    private String nomineeAddress;
    private Double loanAmount;
    private Double savingAmount;
    private String collectionType;
    private Integer collectionDay;
    private Integer installmentCount;
    private Double installmentAmount;
    private String issueDate;
    private String emiStartDate;
    private String notes;
}
