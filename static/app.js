/* Jain University Tuck Shop — Client Interactions (Vanilla JS) */

(function () {
    "use strict";

    // ---------------- Student Portal Logic ---------------- //
    const orderForm = document.getElementById("printOrderForm");
    if (orderForm) {
        const usnInput = document.getElementById("usn");
        const usnFlagAlert = document.getElementById("usnFlagAlert");
        const pdfInput = document.getElementById("pdf_file");
        const fileInfoPanel = document.getElementById("fileInfoPanel");
        const fileNameBadge = document.getElementById("fileNameBadge");
        const fileSizeBadge = document.getElementById("fileSizeBadge");
        const fileDetectStatus = document.getElementById("fileDetectStatus");
        const pageCountInput = document.getElementById("page_count");
        const pageCountHint = document.getElementById("pageCountHint");
        const copiesInput = document.getElementById("copies");
        const finishingSelect = document.getElementById("finishing");
        const printTypeRadios = orderForm.querySelectorAll('input[name="print_type"]');
        const sidesRadios = orderForm.querySelectorAll('input[name="sides"]');
        const paymentRadios = orderForm.querySelectorAll('input[name="payment_method"]');
        const payOnlineRadio = document.getElementById("payOnlineRadio");
        const payCounterRadio = document.getElementById("payCounterRadio");
        const payCounterLabel = document.getElementById("payCounterLabel");
        const counterWarningBox = document.getElementById("counterWarningBox");
        const submitOrderBtn = document.getElementById("submitOrderBtn");

        const costBreakdownText = document.getElementById("costBreakdownText");
        const costTotalDisplay = document.getElementById("costTotalDisplay");

        const upiModal = document.getElementById("upiModal");
        const closeUpiModal = document.getElementById("closeUpiModal");
        const cancelUpiBtn = document.getElementById("cancelUpiBtn");
        const confirmUpiBtn = document.getElementById("confirmUpiBtn");
        const modalUsn = document.getElementById("modalUsn");
        const modalAmount = document.getElementById("modalAmount");
        const modalUpiRef = document.getElementById("modalUpiRef");
        const upiConfirmedInput = document.getElementById("upiConfirmedInput");
        const upiTxnRefInput = document.getElementById("upiTxnRefInput");

        let isUsnFlagged = false;

        function formatRupees(val) {
            return Number.isInteger(val) ? String(val) : val.toFixed(2);
        }

        function computeTotal() {
            const pages = Math.max(1, parseInt(pageCountInput.value, 10) || 1);
            const copies = Math.min(50, Math.max(1, parseInt(copiesInput.value, 10) || 1));
            const selectedType = orderForm.querySelector('input[name="print_type"]:checked');
            const selectedSides = orderForm.querySelector('input[name="sides"]:checked');
            const isColor = selectedType && selectedType.value === "color";
            const isDouble = selectedSides && selectedSides.value === "double";

            const rate = isColor ? (isDouble ? 4 : 5) : (isDouble ? 1.5 : 2);
            const finishing = finishingSelect.value;
            const bindingFee = finishing === "spiral" ? 20 * copies : 0;
            const printCost = Math.round(pages * copies * rate * 100) / 100;
            const total = Math.round((printCost + bindingFee) * 100) / 100;

            let summary = `${pages} page${pages > 1 ? "s" : ""} × ${copies} cop${copies > 1 ? "ies" : "y"} × ₹${formatRupees(rate)} (${isDouble ? "double-sided" : "single-sided"})`;
            if (bindingFee > 0) {
                summary += ` + ₹${formatRupees(bindingFee)} spiral binding`;
            }
            summary += ` = ₹${formatRupees(total)}`;
            costBreakdownText.textContent = summary;
            costTotalDisplay.textContent = `₹${formatRupees(total)}`;
            return total;
        }

        function syncPaymentUI() {
            const selectedMethod = orderForm.querySelector('input[name="payment_method"]:checked');
            const isCounter = selectedMethod && selectedMethod.value === "pay_at_counter";

            if (isCounter) {
                counterWarningBox.classList.remove("hidden");
                submitOrderBtn.textContent = "Submit Pay-at-Counter Order";
            } else {
                counterWarningBox.classList.add("hidden");
                submitOrderBtn.textContent = "Proceed to UPI Payment & Submit";
            }
        }

        async function checkUsnFlag() {
            const cleanUsn = usnInput.value.trim().toUpperCase();
            usnInput.value = cleanUsn;
            if (cleanUsn.length < 6) {
                usnFlagAlert.classList.add("hidden");
                isUsnFlagged = false;
                payCounterRadio.disabled = false;
                payCounterLabel.classList.remove("payment-disabled");
                return;
            }

            try {
                const res = await fetch(`/api/check-usn?usn=${encodeURIComponent(cleanUsn)}`);
                if (!res.ok) return;
                const data = await res.json();

                if (data.is_flagged) {
                    isUsnFlagged = true;
                    usnFlagAlert.innerHTML =
                        `<strong>USN Flagged (${data.active_no_shows} No-Show):</strong> ` +
                        `USN <code>${data.usn}</code> has ₹${data.unpaid_dues} in uncollected orders ` +
                        `(Code: ${data.no_show_codes.join(", ")}). <strong>Pay at Counter is disabled</strong> until cleared by staff. ` +
                        `You can still place prepaid orders using Pay Now (UPI).`;
                    usnFlagAlert.classList.remove("hidden");

                    payCounterRadio.disabled = true;
                    payCounterLabel.classList.add("payment-disabled");
                    payOnlineRadio.checked = true;
                    syncPaymentUI();
                } else {
                    isUsnFlagged = false;
                    usnFlagAlert.classList.add("hidden");
                    payCounterRadio.disabled = false;
                    payCounterLabel.classList.remove("payment-disabled");
                }
            } catch (_) {
                // Silent network fallback; server still enforces flag rules on submit.
            }
        }

        async function inspectSelectedPdf() {
            const file = pdfInput.files && pdfInput.files[0];
            if (!file) {
                fileInfoPanel.classList.add("hidden");
                return;
            }

            const sizeMB = file.size / (1024 * 1024);
            const sizeLabel = sizeMB >= 1
                ? `${sizeMB.toFixed(2)} MB`
                : `${(file.size / 1024).toFixed(1)} KB`;

            fileNameBadge.textContent = file.name;
            fileSizeBadge.textContent = sizeLabel;
            fileInfoPanel.classList.remove("hidden");

            if (!file.name.toLowerCase().endsWith(".pdf")) {
                fileDetectStatus.textContent = "Invalid file: .pdf required";
                fileDetectStatus.className = "badge badge-red";
                fileDetectStatus.classList.remove("hidden");
                return;
            }
            if (file.size > 20 * 1024 * 1024) {
                fileDetectStatus.textContent = "Exceeds 20 MB limit";
                fileDetectStatus.className = "badge badge-red";
                fileDetectStatus.classList.remove("hidden");
                return;
            }

            fileDetectStatus.textContent = "Inspecting pages...";
            fileDetectStatus.className = "badge badge-orange";
            fileDetectStatus.classList.remove("hidden");

            const fd = new FormData();
            fd.append("pdf_file", file);

            try {
                const res = await fetch("/api/inspect-pdf", { method: "POST", body: fd });
                const data = await res.json();
                if (!res.ok) {
                    fileDetectStatus.textContent = data.error || "Invalid PDF";
                    fileDetectStatus.className = "badge badge-red";
                    return;
                }
                if (data.auto_detected && data.pages) {
                    pageCountInput.value = data.pages;
                    fileDetectStatus.textContent = `${data.pages} page${data.pages > 1 ? "s" : ""} detected`;
                    fileDetectStatus.className = "badge badge-blue";
                    pageCountHint.textContent = "Auto-detected from PDF (you can adjust if printing a subset)";
                } else {
                    fileDetectStatus.textContent = "Enter page count manually";
                    fileDetectStatus.className = "badge badge-orange";
                    pageCountHint.textContent = "Could not auto-detect pages; please enter total pages manually.";
                }
                computeTotal();
            } catch (_) {
                fileDetectStatus.textContent = "Verify page count manually";
                fileDetectStatus.className = "badge badge-orange";
            }
        }

        function openUpiConfirmation() {
            const total = computeTotal();
            modalUsn.textContent = usnInput.value.trim().toUpperCase() || "-";
            modalAmount.textContent = `₹${formatRupees(total)}`;
            upiModal.classList.remove("hidden");
        }

        function closeModal() {
            upiModal.classList.add("hidden");
        }

        usnInput.addEventListener("blur", checkUsnFlag);
        usnInput.addEventListener("input", function () {
            if (this.value.trim().length >= 9) {
                checkUsnFlag();
            }
        });
        pdfInput.addEventListener("change", inspectSelectedPdf);
        pageCountInput.addEventListener("input", computeTotal);
        copiesInput.addEventListener("input", computeTotal);
        finishingSelect.addEventListener("change", computeTotal);
        printTypeRadios.forEach((r) => r.addEventListener("change", computeTotal));
        sidesRadios.forEach((r) => r.addEventListener("change", computeTotal));
        paymentRadios.forEach((r) => r.addEventListener("change", syncPaymentUI));

        closeUpiModal.addEventListener("click", closeModal);
        cancelUpiBtn.addEventListener("click", closeModal);
        confirmUpiBtn.addEventListener("click", function () {
            upiConfirmedInput.value = "1";
            upiTxnRefInput.value = modalUpiRef.value.trim();
            closeModal();
            orderForm.submit();
        });

        orderForm.addEventListener("submit", function (event) {
            if (!orderForm.checkValidity()) {
                return;
            }
            const selectedMethod = orderForm.querySelector('input[name="payment_method"]:checked');
            if (isUsnFlagged && selectedMethod && selectedMethod.value === "pay_at_counter") {
                event.preventDefault();
                payOnlineRadio.checked = true;
                syncPaymentUI();
                return;
            }
            if (selectedMethod && selectedMethod.value === "online_upi" && upiConfirmedInput.value !== "1") {
                event.preventDefault();
                openUpiConfirmation();
            }
        });

        computeTotal();
        syncPaymentUI();
    }

    // ---------------- Staff Dashboard Auto-Refresh ---------------- //
    const toggleRefreshBtn = document.getElementById("toggleAutoRefreshBtn");
    if (toggleRefreshBtn) {
        let refreshTimer = null;

        function startRefresh() {
            stopRefresh();
            refreshTimer = setInterval(function () {
                const activeEl = document.activeElement;
                const isTyping = activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA");
                if (!isTyping) {
                    window.location.reload();
                }
            }, 15000);
        }

        function stopRefresh() {
            if (refreshTimer) {
                clearInterval(refreshTimer);
                refreshTimer = null;
            }
        }

        const savedPref = sessionStorage.getItem("staffAutoRefresh");
        if (savedPref === "0") {
            toggleRefreshBtn.dataset.enabled = "0";
            toggleRefreshBtn.textContent = "Auto-Refresh: OFF";
        } else {
            startRefresh();
        }

        toggleRefreshBtn.addEventListener("click", function () {
            const isEnabled = toggleRefreshBtn.dataset.enabled === "1";
            if (isEnabled) {
                toggleRefreshBtn.dataset.enabled = "0";
                toggleRefreshBtn.textContent = "Auto-Refresh: OFF";
                sessionStorage.setItem("staffAutoRefresh", "0");
                stopRefresh();
            } else {
                toggleRefreshBtn.dataset.enabled = "1";
                toggleRefreshBtn.textContent = "Auto-Refresh: ON (15s)";
                sessionStorage.setItem("staffAutoRefresh", "1");
                startRefresh();
            }
        });
    }
})();
