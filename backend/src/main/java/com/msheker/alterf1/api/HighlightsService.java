package com.msheker.alterf1.api;

import java.util.List;

import org.springframework.stereotype.Service;

import com.msheker.alterf1.api.StandingsDtos.Highlight;

/**
 * Seasons whose champion changes under another system (PLAN.md §2.0 and §4), backed by the shared
 * {@link ChampionshipHistoryCache} so history is only scored once.
 */
@Service
public class HighlightsService {

    private final ChampionshipHistoryCache history;

    public HighlightsService(ChampionshipHistoryCache history) {
        this.history = history;
    }

    public List<Highlight> highlights() {
        return history.highlights();
    }
}
