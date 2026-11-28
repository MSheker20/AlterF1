package com.msheker.alterf1.api;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.msheker.alterf1.api.DriverDtos.DriverDetail;
import com.msheker.alterf1.api.DriverDtos.DriverSummary;

@RestController
@RequestMapping("/api/v1/drivers")
public class DriverController {

    private final DriverService service;

    public DriverController(DriverService service) {
        this.service = service;
    }

    /** Every driver with at least one championship race entry, sorted by last name then name. */
    @GetMapping
    public List<DriverSummary> drivers() {
        return service.drivers();
    }

    /** Driver profile, career stats, seasons, and championships under every historical points system. */
    @GetMapping("/{id}")
    public DriverDetail driver(@PathVariable String id) {
        return service.driver(id);
    }
}
