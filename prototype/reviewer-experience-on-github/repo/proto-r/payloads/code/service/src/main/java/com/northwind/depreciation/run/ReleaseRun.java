package com.northwind.depreciation.run;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

/** Releases a submitted run (DEP-E03-S04-T1). Covers DEP-BR-050 and DEP-BR-003. */
@ApplicationScoped
public class ReleaseRun {

    @Inject RunRepository runs;
    @Inject PostingStarter postings;

    public Run release(RunId id, int version, User supervisor) {
        Run run = runs.get(id);
        if (run.version() != version) {
            throw new Problem.VersionMismatch(id, version, run.version());
        }
        if (run.state() != RunState.SUBMITTED) {
            throw new Problem.NotSubmitted(id, run.state());
        }
        if (!supervisor.isSupervisorOf(run.legalEntity())) {
            throw new Problem.NotAuthorised(supervisor, run.legalEntity());
        }
        Run released = run.release(supervisor);
        runs.save(released);
        postings.start(released);
        return released;
    }
}
