package com.billing.loan.dto;

import lombok.Data;

@Data
public class LoanDocumentData {
    private Long id;
    private Long loanId;
    private String fileName;
    private String contentType;
    private Long size;
    private String uploadedOn;
}
