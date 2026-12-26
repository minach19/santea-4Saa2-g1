package com.santea.servicesantequotidienne.googlehealth;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;

public interface GoogleHealthOAuthStateRepository extends JpaRepository<GoogleHealthOAuthState, String> {
    @Modifying
    @Transactional
    @Query("update GoogleHealthOAuthState s set s.consumed = true where s.state = :state and s.consumed = false and s.createdAt >= :cutoff")
    int consumeOnce(@Param("state") String state, @Param("cutoff") Instant cutoff);
}
