package com.northwind.depreciation.run;

import static org.junit.jupiter.api.Assertions.*;

import io.quarkus.test.junit.QuarkusTest;
import org.junit.jupiter.api.Test;

@QuarkusTest
class ReleaseRunTest {

    @Test // DEP-BR-050
    void aSupervisorReleasesASubmittedRun() { /* ... */ }

    @Test // DEP-BR-003, DEP-BR-050
    void theSupervisorWhoPreparedTheRunCannotReleaseIt() { /* ... */ }

    @Test // DEP-BR-003
    void theSupervisorWhoSubmittedTheRunCannotReleaseIt() { /* ... */ }

    @Test // DEP-BR-052
    void anOutdatedRunCannotBeReleased() { /* ... */ }
}
