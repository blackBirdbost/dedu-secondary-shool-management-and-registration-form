async function handleLoginSubmit(event) {
  if (event) event.preventDefault();
  if (!loginOutput) return;

  loginOutput.textContent = "Signing in...";

  try {
    const identifier = String(loginIdentifier?.value || "").trim().toLowerCase();
    const password = String(loginPassword?.value || "");

    if (!identifier || !password) {
      loginOutput.textContent = "Please enter both your username/email and password.";
      return;
    }

    let emailToUse = identifier;

    if (!identifier.includes("@") || identifier.startsWith("deduhababosecondary@")) {
      const resolved = await resolveLoginEmail(identifier);
      if (!resolved) {
        loginOutput.textContent = `Username "${identifier}" was not found. Check your username or password.`;
        return;
      }
      emailToUse = resolved;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: emailToUse,
      password
    });

    if (error) {
      loginOutput.textContent = `Sign-in failed: ${error.message}`;
      return;
    }

    loginOutput.innerHTML = `<strong>Signed in:</strong> ${escapeHtml(data?.user?.email || emailToUse)}`;
    await refreshSessionUI(data.session);
  } catch (err) {
    loginOutput.textContent = `Sign-in error: ${err?.message || String(err)}`;
  }
}

loginForm?.addEventListener("submit", handleLoginSubmit);
