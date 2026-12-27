package com.billing.loan.dto;

import lombok.Data;
import lombok.EqualsAndHashCode;

import java.util.ArrayList;
import java.util.List;

@Data
@EqualsAndHashCode(callSuper = true)
public class BorrowerLoanDetail extends TrackerLoanData {
    private String idType;
    private String idNo;
    private String nomineeName;
    private String nomineePhone;
    private String nomineeRelation;
    private String nomineeAddress;
    private String notes;
    private Double profitAmount;
    private Integer remainingCount;
    private List<CollectionRow> collections = new ArrayList<>();
}
