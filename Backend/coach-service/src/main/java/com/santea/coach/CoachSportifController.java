package com.santea.coach;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/sports-coaches")
public class CoachSportifController {
    private final UserClient users;

    public CoachSportifController(UserClient users) {
        this.users = users;
    }

    @GetMapping
    public List<UserSummary> list() {
        return users.lister();
    }

    @GetMapping("/{id}")
    public UserSummary get(@PathVariable("id") Long id) {
        return users.parId(id);
    }
}
