package com.billing.account.dto;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

@Data
public class BookReport {
    private String account;
    private String fromDate;
    private String toDate;
    private Double opening;
    private Double totalDebit;
    private Double totalCredit;
    private Double closing;
    private List<BookLine> lines = new ArrayList<>();
}
