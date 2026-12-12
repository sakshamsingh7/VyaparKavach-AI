package com.paytm.vyaparkavach.model;

public record Phase2ParametricRequest(
        String assessmentId,
        String businessName,
        String soundboxDeviceId,
        String pinCode,
        double rainfallMm24Hr
) {}
