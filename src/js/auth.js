publishRankingsBtn?.addEventListener("click", async () => {
  directorLeaderboard.textContent = "Approving marks and computing rankings...";
  const res = await computeAndPublishRankings({
    academicYearId: rankYearSelect.value,
    gradeId: rankGradeSelect.value,
    termLabel: rankTermSelect.value,
    actorUserId: currentSession?.user?.id
  });

  if (!res.ok) {
    directorLeaderboard.textContent = `Ranking error: ${res.error}`;
    return;
  }

  directorLeaderboard.innerHTML = res.leaderboard
    .map((row) => {
      const streamBadge =
        row.stream && row.stream !== "none"
          ? ` • ${escapeHtml(row.stream.replaceAll("_", " "))} Rank #${row.streamRank}`
          : "";
      return `
      <div class="list-item">
        <strong>Grade Rank #${row.rank}</strong> (Section Rank #${row.sectionRank}${streamBadge}) • <code>${escapeHtml(row.studentCode)}</code> — ${escapeHtml(row.fullName)} • <strong>${row.totalPoints.toFixed(2)} pts</strong>
      </div>`;
    })
    .join("");

  directorOutput.innerHTML = `<strong>Rankings Published!</strong> Approved ${res.approvedCount} mark row(s).`;
});
