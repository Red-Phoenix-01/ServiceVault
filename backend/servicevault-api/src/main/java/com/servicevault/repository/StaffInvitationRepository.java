package com.servicevault.repository;

import com.servicevault.entity.StaffInvitation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface StaffInvitationRepository extends JpaRepository<StaffInvitation, String> {
    Optional<StaffInvitation> findByInviteCode(String inviteCode);
    List<StaffInvitation> findAllByOrderByCreatedAtDesc();
    Optional<StaffInvitation> findFirstByEmailIgnoreCaseAndStatusOrderByCreatedAtDesc(String email, String status);
}
