package com.billing.loan.dto;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

@Data
public class DashboardData {
    private String fromDate;
    private String toDate;
    private Integer loansIssued;
    private Double loanAmount;
    private Double collectable;
    private Integer collectionCount;
    private Double collectionAmount;
    private Integer openLoans;
    private Integer closedLoans;
    private Integer overdueLoans;
    private Integer todayDueCount;
    private Double todayDueAmount;
    private Double outstanding;
    private Double bookPaid;
    private List<DashboardTypeSlice> byType = new ArrayList<>();
    private List<DashboardDayPoint> collectionsByDay = new ArrayList<>();
    private List<DashboardDayPoint> issuesByDay = new ArrayList<>();
    private List<CollectionRow> recentPayments = new ArrayList<>();
    private List<DashboardDueRow> todayDues = new ArrayList<>();
}
