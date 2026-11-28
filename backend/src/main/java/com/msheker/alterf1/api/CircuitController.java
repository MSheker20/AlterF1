package com.msheker.alterf1.api;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.msheker.alterf1.api.CircuitDtos.CircuitDetail;
import com.msheker.alterf1.api.CircuitDtos.CircuitSummary;

@RestController
@RequestMapping("/api/v1/circuits")
public class CircuitController {

    private final CircuitService service;

    public CircuitController(CircuitService service) {
        this.service = service;
    }

    /** Every circuit that held at least one championship Grand Prix, sorted by name. */
    @GetMapping
    public List<CircuitSummary> circuits() {
        return service.circuits();
    }

    /** Circuit layout, location, race history, and top 5 winning drivers and constructors. */
    @GetMapping("/{id}")
    public CircuitDetail circuit(@PathVariable String id) {
        return service.circuit(id);
    }
}
