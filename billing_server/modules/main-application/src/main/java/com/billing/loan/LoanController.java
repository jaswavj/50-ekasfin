package com.billing.loan;

import com.billing.core.response.ResponseDO;
import com.billing.loan.dto.CollectRequest;
import com.billing.loan.dto.SaveLoanRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/loans")
public class LoanController {

    private final LoanService loanService;
    private final LoanDocumentService loanDocumentService;

    @GetMapping("/borrowers")
    public ResponseDO borrowers(@RequestParam(defaultValue = "") String term) {
        return ok(loanService.searchBorrowers(term));
    }

    @PostMapping
    public ResponseDO create(@RequestBody SaveLoanRequest request) {
        return ok(loanService.create(request));
    }

    @GetMapping("/tracker")
    public ResponseDO tracker(
            @RequestParam(defaultValue = "") String type,
            @RequestParam(defaultValue = "") String term
    ) {
        return ok(loanService.tracker(type, term));
    }

    @GetMapping("/report")
    public ResponseDO report(
            @RequestParam(required = false) Long borrowerId,
            @RequestParam(defaultValue = "") String phone
    ) {
        return ok(loanService.borrowerReport(borrowerId, phone));
    }

    @GetMapping("/date-report")
    public ResponseDO dateReport(
            @RequestParam(defaultValue = "") String from,
            @RequestParam(defaultValue = "") String to
    ) {
        return ok(loanService.dateReport(from, to));
    }

    @GetMapping("/dashboard")
    public ResponseDO dashboard(
            @RequestParam(defaultValue = "") String from,
            @RequestParam(defaultValue = "") String to
    ) {
        return ok(loanService.dashboard(from, to));
    }

    @GetMapping("/savings")
    public ResponseDO savings() {
        return ok(loanService.savingCustomers());
    }

    @GetMapping("/savings/{borrowerId}")
    public ResponseDO savingLedger(@PathVariable long borrowerId) {
        return ok(loanService.savingLedger(borrowerId));
    }

    @PostMapping("/savings/{borrowerId}/settle")
    public ResponseDO settleSaving(@PathVariable long borrowerId, @RequestBody CollectRequest request) {
        return ok(loanService.settleSaving(borrowerId, request));
    }

    @GetMapping("/payments")
    public ResponseDO payments(
            @RequestParam(defaultValue = "") String term,
            @RequestParam(required = false) Long borrowerId,
            @RequestParam(defaultValue = "") String from,
            @RequestParam(defaultValue = "") String to
    ) {
        return ok(loanService.paymentHistory(term, borrowerId, from, to));
    }

    @GetMapping("/{id}/collections")
    public ResponseDO collections(@PathVariable long id) {
        return ok(loanService.collections(id));
    }

    @PostMapping("/{id}/collect")
    public ResponseDO collect(@PathVariable long id, @RequestBody CollectRequest request) {
        return ok(loanService.collect(id, request));
    }

    @DeleteMapping("/collections/{id}")
    public ResponseDO cancelCollection(@PathVariable long id) {
        return ok(loanService.cancelCollection(id));
    }

    @DeleteMapping("/{id}")
    public ResponseDO cancelLoan(@PathVariable long id) {
        return ok(loanService.cancelLoan(id));
    }

    @GetMapping("/{id}/documents")
    public ResponseDO documents(@PathVariable long id) {
        return ok(loanDocumentService.list(id));
    }

    @PostMapping(value = "/{id}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseDO upload(@PathVariable long id, @RequestParam("files") MultipartFile[] files) {
        return ok(loanDocumentService.save(id, files));
    }

    @GetMapping("/{id}/documents/{docId}/file")
    public ResponseEntity<byte[]> documentFile(@PathVariable long id, @PathVariable long docId) {
        Map<String, Object> payload = loanDocumentService.file(id, docId);
        byte[] bytes = (byte[]) payload.get("bytes");
        String type = String.valueOf(payload.get("contentType"));
        String name = String.valueOf(payload.get("fileName"));
        MediaType media;
        try {
            media = MediaType.parseMediaType(type);
        } catch (Exception ex) {
            media = MediaType.IMAGE_JPEG;
        }
        return ResponseEntity.ok()
                .contentType(media)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + name.replace("\"", "") + "\"")
                .header(HttpHeaders.CACHE_CONTROL, "private, max-age=86400")
                .body(bytes);
    }

    @DeleteMapping("/{id}/documents/{docId}")
    public ResponseDO deleteDocument(@PathVariable long id, @PathVariable long docId) {
        loanDocumentService.delete(id, docId);
        return ok(true);
    }

    private ResponseDO ok(Object data) {
        ResponseDO response = new ResponseDO();
        response.setSuccess(true);
        response.setData(data);
        return response;
    }
}
