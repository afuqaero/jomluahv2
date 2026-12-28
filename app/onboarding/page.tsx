"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check } from "@phosphor-icons/react";
import { neon as neon } from "../lib/neonClient";
import { clearChatEncryptionKeys } from "../lib/chatEncryption";
import { Buddy, BuddyCrowd } from "../components/Buddy";
import { rememberAskedForDetails } from "../lib/studentDetails";
import { StudentDetailsSteps } from "./StudentDetailsSteps";
import { useInactivityLogout } from "../lib/useInactivityLogout";
import { goalOptions, mentalHistoryOptions, toggleGoal, toggleMentalHistory } from "../lib/onboardingProfile";

export default function OnboardingPage() {
  const router = useRouter();
  useInactivityLogout();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  // Wizard state: 1 (intro) | 2 (age) | 3 (gender) | 4 (mental illness) | 5 (goals) | 6 (success) | 7 (set password) | 8 (contact details)
  const [step, setStep] = useState<number>(1);
  const [errorMsg, setErrorMsg] = useState("");
  // Students who finished onboarding before contact details existed see only that part.
  const [detailsOnly, setDetailsOnly] = useState(false);
  const [hasStudentId, setHasStudentId] = useState(true);

  // Answers states
  const [age, setAge] = useState<number | "">("");
  const [gender, setGender] = useState<"Male" | "Female" | "">("");
  const [selectedIllness, setSelectedIllness] = useState<string[]>([]);
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);

  // Auth session check
  useEffect(() => {
    const checkSession = async () => {
      try {
        const { data: { session } } = await neon.auth.getSession();
        if (!session) {
          router.push("/login?redirectTo=/onboarding");
        } else {
          setUserId(session.user.id);
          setUserEmail(session.user.email || null);

          const accountsResult = await neon.auth.listAccounts();
          const hasCredentialAccount = !accountsResult.error && accountsResult.data?.some((account) => account.providerId === "credential");
          setNeedsPassword(!hasCredentialAccount);

          // Check if user wants to reset onboarding
          const searchParams = new URLSearchParams(window.location.search);
          const setPasswordOnly = searchParams.get("setPassword") === "1";
          if (setPasswordOnly && !hasCredentialAccount) {
            setStep(7);
            setLoading(false);
            return;
          }
          if (searchParams.get("reset") === "true") {
            // Clear the onboarding completed cookie
            document.cookie = "jl_ob=; path=/; max-age=0; SameSite=Lax";
            
            // Set onboarding completed to false in DB
            await neon
              .from("profiles")
              .upsert({
                id: session.user.id,
                email: session.user.email || null,
                onboarding_completed: false
              });

            // Replace URL to clean up query param without reloading/redirect loop
            router.replace("/onboarding");
            setStep(1);
            setLoading(false);
            return;
          }

          // Check if user already finished onboarding
          const { data: profile, error } = await neon
            .from("profiles")
            .select("onboarding_completed, student_id")
            .eq("id", session.user.id)
            .single();

          if (error) {
            console.error("Error fetching onboarding profile:", error);
            // If the profile doesn't exist yet or query fails, let them proceed with onboarding to create/update it
            setLoading(false);
          } else if (profile?.onboarding_completed && searchParams.get("details") === "1") {
            setHasStudentId(Boolean(profile.student_id));
            setDetailsOnly(true);
            setStep(8);
            setLoading(false);
          } else if (profile?.onboarding_completed) {
            document.cookie = "jl_ob=1; path=/; max-age=31536000; SameSite=Lax";
            router.push("/chat");
          } else {
            setHasStudentId(Boolean(profile?.student_id));
            setLoading(false);
          }
        }
      } catch (err) {
        console.error("Onboarding session check failed:", err);
        setLoading(false);
      }
    };
    checkSession();
  }, [router]);

  const handleNext = () => {
    setErrorMsg("");

    if (step === 2) {
      if (!age || Number(age) <= 0 || Number(age) > 120) {
        setErrorMsg("Please enter a valid age between 1 and 120");
        return;
      }
    } else if (step === 3) {
      if (!gender) {
        setErrorMsg("Please select your gender");
        return;
      }
    } else if (step === 4) {
      if (selectedIllness.length === 0) {
        setErrorMsg("Please select at least one option (choose 'None' if applicable)");
        return;
      }
    } else if (step === 5) {
      if (selectedGoals.length === 0) {
        setErrorMsg("Please select at least one goal");
        return;
      }
      // Save answers and move to success step
      saveOnboardingData();
      return;
    }

    setStep(step + 1);
  };

  const handleBack = () => {
    setErrorMsg("");
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const handleExitToSignIn = async () => {
    setSaving(true);
    document.cookie = "jl_ob=; path=/; max-age=0; SameSite=Lax";
    clearChatEncryptionKeys();
    try {
      await neon.auth.signOut();
    } finally {
      router.replace("/login");
      setSaving(false);
    }
  };

  const toggleIllness = (option: string) => {
    setErrorMsg("");
    setSelectedIllness(toggleMentalHistory(selectedIllness, option));
  };

  const handleGoalToggle = (option: string) => {
    setErrorMsg("");
    setSelectedGoals(toggleGoal(selectedGoals, option));
  };

  const saveOnboardingData = async () => {
    if (!userId) return;
    setSaving(true);
    setErrorMsg("");

    try {
      const { error } = await neon
        .from("profiles")
        .upsert({
          id: userId,
          email: userEmail,
          onboarding_completed: true,
          age: Number(age),
          gender,
          mental_history: selectedIllness,
          goals: selectedGoals
        });

      if (error) {
        setErrorMsg(error.message);
      } else {
        // Set lightweight cookie so middleware can skip the DB profile query on every request
        document.cookie = "jl_ob=1; path=/; max-age=31536000; SameSite=Lax";
        setStep(8);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save details");
    } finally {
      setSaving(false);
    }
  };

  const saveStudentId = async (studentId: string) => {
    if (!userId) return "Sign in again to save your details.";
    const { error } = await neon.from("profiles").update({ student_id: studentId }).eq("id", userId);
    return error ? "Your student ID could not be saved. Please try again." : "";
  };

  const finishDetails = () => {
    if (userId) rememberAskedForDetails(userId);
    if (detailsOnly) window.location.href = "/chat";
    else setStep(6);
  };

  const handleSetPassword = async () => {
    setErrorMsg("");
    if (newPassword.length < 8) {
      setErrorMsg("Password must be at least 8 characters");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMsg("Passwords do not match");
      return;
    }

    setSaving(true);
    try {
      const { error } = await neon.auth.setPassword({ newPassword });
      if (error) {
        setErrorMsg(error.message || "Could not set your password");
        return;
      }
      setNeedsPassword(false);
      setNewPassword("");
      setConfirmNewPassword("");
      setStep(6);
      window.history.replaceState({}, "", "/onboarding");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Could not set your password");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[#f7f6ff]">
        <div className="text-[#635bdf] text-xl font-bold tracking-wider animate-pulse">Loading setup...</div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-center bg-[#f7f6ff] overflow-hidden font-sans">
      
      <div key={step} className="relative z-10 w-full max-w-[460px] min-h-screen flex flex-col justify-between py-12 px-6 animate-page-entrance">
        
        {/* Header Back Button */}
        <header className="flex items-center justify-between w-full mb-8 min-h-[38px]">
          {step > 1 && step < 6 && (
            <button onClick={handleBack} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#e4e2fb] text-[#3c3489] hover:border-[#635bdf] transition-all text-sm font-bold cursor-pointer hover:scale-[1.02] active:scale-[0.98]">
              <ArrowLeft weight="bold" className="w-4 h-4" />
              <span>Back</span>
            </button>
          )}
          {(step === 1 || step >= 6) && <span aria-hidden="true" />}
          <button type="button" onClick={() => void handleExitToSignIn()} disabled={saving} className="ml-auto rounded-full border border-[#e4e2fb] bg-white px-4 py-2 text-sm font-bold text-[#3c3489] transition-all hover:border-[#635bdf] disabled:cursor-wait disabled:opacity-60">
            Back to sign in
          </button>
        </header>

        {step === 8 && <StudentDetailsSteps needsStudentId={!hasStudentId} saveStudentId={saveStudentId} onDone={finishDetails} onSkip={finishDetails} />}

        {/* Wizard Main Content */}
        {step !== 8 && <><div className="text-center flex-1 flex flex-col justify-center mb-8">
          {step === 6 && !needsPassword ? <BuddyCrowd say="Yay!" /> : <Buddy who={(["clipboard", "birthday", "mirror", "listenMug", "goalFlag", "wave", "holdKey"] as const)[step - 1]} say={["Let's get to know you!", "How old?", "About you", "I'm listening.", "Aim for it!", "Almost there!", "Lock it up!"][step - 1]} />}

          {/* Step titles */}
          <h2 className="text-2xl sm:text-3xl font-extrabold leading-snug text-[#1e1b4b] mb-6 max-w-[380px] mx-auto">
            {step === 1 && "Welcome to JomLuah! Let's personalize your private space."}
            {step === 2 && "First, how old are you?"}
            {step === 3 && "What is your gender?"}
            {step === 4 && "Do you have any past history of mental illness?"}
            {step === 5 && "What goals do you want to focus on here?"}
            {step === 6 && (needsPassword ? "Add a password so you can use either sign-in method." : "You are all set!")}
            {step === 7 && "Add a password to your Google account."}
          </h2>

          {errorMsg && (
            <div className="w-full p-4 rounded-2xl bg-red-500/12 border border-red-500/30 text-red-700 text-sm font-semibold max-w-full text-center mb-4 animate-pop-in">
              {errorMsg}
            </div>
          )}

          {/* Step Input Elements */}
          <div className="w-full">
            
            {step === 1 && (
              <p className="text-[#5b6278] text-base sm:text-lg leading-relaxed max-w-[320px] mx-auto">
                I will ask you a few quick questions so your AI companion can support you best. You can change your answers later in User personalisation.
              </p>
            )}

            {step === 2 && (
              <input
                type="number"
                value={age}
                onChange={(e) => setAge(e.target.value !== "" ? Number(e.target.value) : "")}
                placeholder="Enter your age..."
                className="w-full rounded-2xl border border-[#e4e2fb] bg-white py-4 px-6 text-lg text-[#1e1b4b] font-sans outline-none placeholder:text-[#9a9fb8] focus:border-[#635bdf] transition-colors text-center"
                min="1"
                max="120"
                autoFocus
              />
            )}

            {step === 3 && (
              <div className="flex flex-col gap-4">
                {["Male", "Female"].map((g) => (
                  <button
                    key={g}
                    onClick={() => setGender(g as "Male" | "Female")}
                    className={`w-full py-4 px-6 rounded-2xl border text-lg font-bold transition-all hover:scale-[1.01] ${
                      gender === g
                        ? "bg-[#635bdf] text-white border-[#635bdf] shadow-lg"
                        : "bg-white text-[#3c3489] border-[#e4e2fb] hover:border-[#635bdf]"
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            )}

            {step === 4 && (
              <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto scrollbar-thin pr-1">
                {mentalHistoryOptions.map((option) => {
                  const isSelected = selectedIllness.includes(option);
                  return (
                    <button
                      key={option}
                      onClick={() => toggleIllness(option)}
                      className={`w-full py-3 px-5 rounded-2xl border text-sm font-semibold transition-all flex items-center justify-between hover:scale-[1.005] ${
                        isSelected
                          ? "bg-[#635bdf] text-white border-[#635bdf] shadow-md"
                          : "bg-white text-[#3c3489] border-[#e4e2fb] hover:border-[#635bdf]"
                      }`}
                    >
                      <span>{option}</span>
                      {isSelected && <Check weight="bold" className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {step === 5 && (
              <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto scrollbar-thin pr-1">
                {goalOptions.map((option) => {
                  const isSelected = selectedGoals.includes(option);
                  return (
                    <button
                      key={option}
                      onClick={() => handleGoalToggle(option)}
                      className={`w-full py-3 px-5 rounded-2xl border text-sm font-semibold transition-all flex items-center justify-between hover:scale-[1.005] ${
                        isSelected
                          ? "bg-[#635bdf] text-white border-[#635bdf] shadow-md"
                          : "bg-white text-[#3c3489] border-[#e4e2fb] hover:border-[#635bdf]"
                      }`}
                    >
                      <span>{option}</span>
                      {isSelected && <Check weight="bold" className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {step === 6 && (
              <div className="space-y-4">
                {needsPassword && (
                  <div className="space-y-3 text-left">
                    <input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="Create a password (8+ characters)" autoComplete="new-password" minLength={8} className="w-full rounded-2xl border border-[#e4e2fb] bg-white py-4 px-6 text-lg text-[#1e1b4b] font-sans outline-none placeholder:text-[#9a9fb8] focus:border-[#635bdf] transition-colors" />
                    <input type="password" value={confirmNewPassword} onChange={(event) => setConfirmNewPassword(event.target.value)} placeholder="Confirm your password" autoComplete="new-password" className="w-full rounded-2xl border border-[#e4e2fb] bg-white py-4 px-6 text-lg text-[#1e1b4b] font-sans outline-none placeholder:text-[#9a9fb8] focus:border-[#635bdf] transition-colors" />
                  </div>
                )}
                <p className="text-[#5b6278] text-lg leading-relaxed max-w-[320px] mx-auto">
                  {needsPassword ? "Your Google account is already secure. Adding a password lets you switch between Google and email sign-in." : "Good luck using the system! We are so glad to have you here."}
                </p>
              </div>
            )}

            {step === 7 && (
              <div className="space-y-3 text-left">
                <input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="Create a password (8+ characters)" autoComplete="new-password" minLength={8} className="w-full rounded-2xl border border-[#e4e2fb] bg-white py-4 px-6 text-lg text-[#1e1b4b] font-sans outline-none placeholder:text-[#9a9fb8] focus:border-[#635bdf] transition-colors" autoFocus />
                <input type="password" value={confirmNewPassword} onChange={(event) => setConfirmNewPassword(event.target.value)} placeholder="Confirm your password" autoComplete="new-password" className="w-full rounded-2xl border border-[#e4e2fb] bg-white py-4 px-6 text-lg text-[#1e1b4b] font-sans outline-none placeholder:text-[#9a9fb8] focus:border-[#635bdf] transition-colors" />
                <p className="pt-2 text-center text-sm leading-6 text-[#6b7196]">This adds a password to the same JomLuah user ID. Your chats, journal, profile, and memories remain unchanged.</p>
              </div>
            )}

          </div>
        </div>

        {/* Wizard Footer Controls */}
        <div className="w-full mt-4">
          <div className="w-full mb-8">
            {step === 1 && (
              <button onClick={handleNext} className="w-full py-4 px-8 rounded-2xl bg-[#635bdf] text-white font-extrabold text-base tracking-wider shadow-lg shadow-[#635bdf]/25 hover:-translate-y-0.5 hover:bg-[#5148cf] active:scale-[0.99] transition-all cursor-pointer disabled:cursor-wait disabled:opacity-70">
                LET&apos;S GO!
              </button>
            )}
            {step > 1 && step < 5 && (
              <button onClick={handleNext} className="w-full py-4 px-8 rounded-2xl bg-[#635bdf] text-white font-extrabold text-base tracking-wider shadow-lg shadow-[#635bdf]/25 hover:-translate-y-0.5 hover:bg-[#5148cf] active:scale-[0.99] transition-all cursor-pointer disabled:cursor-wait disabled:opacity-70">
                CONTINUE
              </button>
            )}
            {step === 5 && (
              <button onClick={handleNext} disabled={saving} className="w-full py-4 px-8 rounded-2xl bg-[#635bdf] text-white font-extrabold text-base tracking-wider shadow-lg shadow-[#635bdf]/25 hover:-translate-y-0.5 hover:bg-[#5148cf] active:scale-[0.99] transition-all cursor-pointer disabled:cursor-wait disabled:opacity-70">
                {saving ? "SAVING..." : "CONTINUE"}
              </button>
            )}
            {step === 6 && needsPassword && (
              <>
                <button onClick={() => void handleSetPassword()} disabled={saving} className="w-full py-4 px-8 rounded-2xl bg-[#635bdf] text-white font-extrabold text-base tracking-wider shadow-lg shadow-[#635bdf]/25 hover:-translate-y-0.5 hover:bg-[#5148cf] active:scale-[0.99] transition-all cursor-pointer disabled:cursor-wait disabled:opacity-70">
                  {saving ? "SAVING..." : "SET PASSWORD"}
                </button>
                <button onClick={() => { window.location.href = "/chat"; }} className="mt-3 w-full py-2 text-sm font-semibold text-[#6b7196] hover:text-[#3c3489]">Skip for now</button>
              </>
            )}
            {step === 6 && !needsPassword && (
              <button onClick={() => { window.location.href = "/chat"; }} className="w-full py-4 px-8 rounded-2xl bg-[#635bdf] text-white font-extrabold text-base tracking-wider shadow-lg shadow-[#635bdf]/25 hover:-translate-y-0.5 hover:bg-[#5148cf] active:scale-[0.99] transition-all cursor-pointer disabled:cursor-wait disabled:opacity-70">
                OPEN PROXIMA CHAT
              </button>
            )}
            {step === 7 && (
              <>
                <button onClick={() => void handleSetPassword()} disabled={saving} className="w-full py-4 px-8 rounded-2xl bg-[#635bdf] text-white font-extrabold text-base tracking-wider shadow-lg shadow-[#635bdf]/25 hover:-translate-y-0.5 hover:bg-[#5148cf] active:scale-[0.99] transition-all cursor-pointer disabled:cursor-wait disabled:opacity-70">
                  {saving ? "SAVING..." : "SET PASSWORD"}
                </button>
                <button onClick={() => { window.location.href = "/chat"; }} className="mt-3 w-full py-2 text-sm font-semibold text-[#6b7196] hover:text-[#3c3489]">Skip for now</button>
              </>
            )}
          </div>

          {/* Dots Indicator */}
          {step < 6 && (
            <div className="flex gap-2 justify-center pt-4">
              {[1, 2, 3, 4, 5].map((s) => (
                <div
                  key={s}
                  className={`w-2 h-2 rounded-full transition-all duration-300 ${
                    s === step ? "bg-[#635bdf] scale-125" : s < step ? "bg-[#635bdf]/60" : "bg-[#635bdf]/20"
                  }`}
                />
              ))}
            </div>
          )}
        </div></>}

      </div>
    </div>
  );
}
