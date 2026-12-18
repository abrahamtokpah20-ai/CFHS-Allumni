'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = SUPABASE_URL && SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;
const publicClient = SUPABASE_URL && SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY, {auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}) : null;
const POSITIONS = ['President','Vice President','Secretary General','Financial Secretary','Treasurer','Spokesperson / PRO'];

function Notice({ children, type='info' }) { return children ? <div className={`notice ${type}`} role="status">{children}</div> : null; }
function Field({ label, children }) { return <label className="field"><span>{label}</span>{children}</label>; }

export default function Home() {
  const [tab, setTab] = useState('home');
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [settings, setSettings] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [myCandidates, setMyCandidates] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [commissionerCandidates, setCommissionerCandidates] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [noticeType, setNoticeType] = useState('info');
  const [installPrompt, setInstallPrompt] = useState(null);
  const [authMode, setAuthMode] = useState('register');
  const [registration, setRegistration] = useState({full_name:'',phone:'',current_address:'',graduation_year:'',classmate_reference:'',pin:'',pin_confirmation:''});
  const [loginForm, setLoginForm] = useState({phone:'',pin:''});
  const [candidateForm, setCandidateForm] = useState({position:POSITIONS[0],statement:'',qualifications:''});
  const [votePosition, setVotePosition] = useState(POSITIONS[0]);
  const [voteCandidate, setVoteCandidate] = useState('');
  const [physicalVote, setPhysicalVote] = useState({voter_id:'',position:POSITIONS[0],candidate_id:''});
  const [statusChoice, setStatusChoice] = useState('registration');

  const isCommissioner = !!profile?.is_commissioner && profile?.verification_status === 'approved';
  const currentCandidates = useMemo(() => candidates.filter(c => c.position === votePosition), [candidates, votePosition]);
  const physicalCandidates = useMemo(() => candidates.filter(c => c.position === physicalVote.position), [candidates, physicalVote.position]);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({data}) => { setSession(data.session); if (data.session) loadAll(data.session.user); else loadPublic(); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) setTimeout(() => loadAll(nextSession.user), 0);
      else { setProfile(null); loadPublic(); }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    function captureInstallPrompt(event) {
      event.preventDefault();
      setInstallPrompt(event);
    }

    window.addEventListener('beforeinstallprompt', captureInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', captureInstallPrompt);
  }, []);

  async function loadPublic() {
    setLoading(true);
    const [settingsRes,candidatesRes,resultsRes] = await Promise.all([
      publicClient.from('election_settings').select('*').order('created_at',{ascending:false}).limit(1).maybeSingle(),
      publicClient.from('public_candidates').select('*').order('position'),
      publicClient.rpc('get_public_results')
    ]);
    if (settingsRes.data) { setSettings(settingsRes.data); setStatusChoice(settingsRes.data.election_status); }
    if (candidatesRes.data) setCandidates(candidatesRes.data);
    if (resultsRes.data) setResults(resultsRes.data);
    setLoading(false);
  }

  async function loadAll(user) {
    setLoading(true);
    try {
      const [settingsRes, candidatesRes, profileRes, resultsRes] = await Promise.all([
        publicClient.from('election_settings').select('*').order('created_at',{ascending:false}).limit(1).maybeSingle(),
        publicClient.from('public_candidates').select('*').order('position'),
        supabase.from('alumni_profiles').select('*').eq('user_id',user.id).maybeSingle(),
        publicClient.rpc('get_public_results')
      ]);
      if (settingsRes.data) { setSettings(settingsRes.data); setStatusChoice(settingsRes.data.election_status); }
      if (candidatesRes.data) setCandidates(candidatesRes.data);
      if (profileRes.data) setProfile(profileRes.data);
      if (resultsRes.data) setResults(resultsRes.data);
      if (profileRes.data?.is_commissioner && profileRes.data?.verification_status === 'approved') await loadCommissionerData();
    } catch (e) { setNotice(e.message); setNoticeType('error'); }
    setLoading(false);
  }

  async function loadCommissionerData() {
    const [p,c] = await Promise.all([
      supabase.from('alumni_profiles').select('*').order('created_at',{ascending:false}),
      supabase.from('candidates').select('id,user_id,position,statement,qualifications,status,submitted_at').order('submitted_at',{ascending:false})
    ]);
    if (!p.error) setProfiles(p.data || []);
    if (!c.error) setCommissionerCandidates(c.data || []);
  }

  function tell(message, type='info') { setNotice(message); setNoticeType(type); }

  async function saveToPhone() {
    if (!installPrompt) {
      tell('To add this portal to your phone, open your browser menu and choose “Add to Home Screen” or “Install app.” On iPhone, use Share → Add to Home Screen.');
      return;
    }
    await installPrompt.prompt();
    setInstallPrompt(null);
  }

  function normalizePhone(value) { return value.replace(/[\s().-]/g, ''); }

  async function submitRegistration(e) {
    e.preventDefault();
    const phone = normalizePhone(registration.phone);
    if (!/^\+[1-9][0-9]{7,14}$/.test(phone)) return tell('Enter your phone number in international format, including the country code, for example +231 88XXXXXXX.','error');
    if (!/^\d{6}$/.test(registration.pin)) return tell('Your PIN must contain exactly six digits.','error');
    if (registration.pin !== registration.pin_confirmation) return tell('The two PIN entries do not match.','error');
    if (!/^\d{4}$/.test(registration.graduation_year)) return tell('Enter your four-digit year of graduation.','error');
    setBusy(true); tell('');
    const {data,error} = await supabase.auth.signUp({phone,password:registration.pin,options:{data:{full_name:registration.full_name.trim()}}});
    if (error) { tell(error.message,'error'); setBusy(false); return; }
    if (!data.session || !data.user) {
      tell('Registration could not finish because phone confirmation is still enabled in Supabase. The portal must have Phone sign-in enabled and Confirm phone turned OFF so no OTP is sent. Please contact the Commissioner before trying again.','error');
      setBusy(false); return;
    }
    const {error:profileError} = await supabase.from('alumni_profiles').insert({
      user_id:data.user.id,
      full_name:registration.full_name.trim(),
      email:null,
      phone,
      current_address:registration.current_address.trim(),
      graduation_year:Number(registration.graduation_year),
      classmate_reference:registration.classmate_reference.trim(),
      verification_status:'pending',
      phone_verified:false
    });
    if (profileError) {
      await supabase.auth.signOut();
      tell(`Your account was created, but the alumni registration could not be saved: ${profileError.message}. Please contact the Commissioner before registering again.`,'error');
    } else {
      setSession(data.session);
      setProfile({user_id:data.user.id,full_name:registration.full_name.trim(),phone,current_address:registration.current_address.trim(),graduation_year:Number(registration.graduation_year),classmate_reference:registration.classmate_reference.trim(),verification_status:'pending',is_commissioner:false});
      tell('Registration submitted successfully. Your details are now waiting for the Election Commissioner to review and approve.','success');
      setRegistration({full_name:'',phone:'',current_address:'',graduation_year:'',classmate_reference:'',pin:'',pin_confirmation:''});
      await loadAll(data.user);
    }
    setBusy(false);
  }

  async function loginWithPin(e) {
    e.preventDefault();
    const phone = normalizePhone(loginForm.phone);
    if (!/^\+[1-9][0-9]{7,14}$/.test(phone)) return tell('Enter your phone number in international format, including the country code.','error');
    if (!/^\d{6}$/.test(loginForm.pin)) return tell('Enter your six-digit PIN.','error');
    setBusy(true); tell('');
    const {data,error} = await supabase.auth.signInWithPassword({phone,password:loginForm.pin});
    if (error) tell('The phone number or PIN is incorrect. Please try again.','error');
    else { setSession(data.session); await loadAll(data.user); tell('You are signed in.','success'); }
    setBusy(false);
  }

  async function logout() { await supabase.auth.signOut(); tell('You have signed out.','success'); }

  async function submitCandidate(e) {
    e.preventDefault();
    if (!profile || profile.verification_status !== 'approved') return tell('Only alumni whose registration is approved can apply for a position.','error');
    if (settings?.election_status !== 'registration') return tell('Candidate applications are closed. Please contact the Election Commissioner.','error');
    if (!candidateForm.statement.trim()) return tell('Please enter your candidate statement.','error');
    setBusy(true); tell('');
    const {data:existing,error:checkError} = await supabase.from('candidates').select('id,status').eq('user_id',session.user.id).eq('position',candidateForm.position).maybeSingle();
    if (checkError) { tell(checkError.message,'error'); setBusy(false); return; }
    if (existing) { tell(`You have already submitted an application for ${candidateForm.position}. You cannot submit another application for the same position.`,'warning'); setBusy(false); return; }
    const {error} = await supabase.from('candidates').insert({user_id:session.user.id,position:candidateForm.position,statement:candidateForm.statement.trim(),qualifications:candidateForm.qualifications.trim(),status:'pending'});
    if (error) tell(error.code==='23505'?'You have already applied for this position.':'Your application could not be submitted: '+error.message,'error');
    else { tell('Your candidacy has been submitted and is awaiting Election Commissioner review.','success'); setCandidateForm({...candidateForm,statement:'',qualifications:''}); }
    setBusy(false); await loadAll(session.user);
  }

  async function castOnlineVote(e) {
    e.preventDefault(); if (!profile || profile.verification_status !== 'approved') return tell('Your alumni voter registration must be approved before voting.','error');
    setBusy(true);
    const {error} = await supabase.rpc('cast_alumni_vote',{p_position:votePosition,p_candidate_id:voteCandidate});
    if (error) tell(error.message,'error'); else { tell(`Your vote for ${votePosition} has been recorded. Thank you for participating.`,'success'); }
    setBusy(false); await loadAll(session.user);
  }

  async function commissionerUpdateVoter(userId,status,voterId) {
    setBusy(true); const {error} = await supabase.rpc('commissioner_update_voter',{p_user_id:userId,p_status:status,p_voter_id:voterId||null,p_phone_verified:false});
    if (error) tell(error.message,'error'); else tell('Alumni voter record updated.','success');
    setBusy(false); await loadCommissionerData();
  }

  async function commissionerUpdateCandidate(id,status) {
    setBusy(true); const {error} = await supabase.rpc('commissioner_update_candidate',{p_candidate_id:id,p_status:status});
    if (error) tell(error.message,'error'); else tell('Candidate status updated.','success');
    setBusy(false); await loadCommissionerData(); await loadAll(session.user);
  }

  async function updateElectionStatus(e) {
    e.preventDefault(); setBusy(true); const {error} = await supabase.rpc('commissioner_set_election_status',{p_status:statusChoice});
    if (error) tell(error.message,'error'); else tell(`Election status changed to ${statusChoice.replace('_',' ')}.`,'success');
    setBusy(false); await loadAll(session.user);
  }

  async function recordPhysicalVote(e) {
    e.preventDefault(); setBusy(true); const {error} = await supabase.rpc('commissioner_record_physical_vote',{p_voter_id:physicalVote.voter_id,p_position:physicalVote.position,p_candidate_id:physicalVote.candidate_id});
    if (error) tell(error.message,'error'); else tell('Physical ballot recorded. This alumnus is now marked as having voted for this position.','success');
    setBusy(false); setPhysicalVote({...physicalVote,voter_id:'',candidate_id:''}); await loadAll(session.user);
  }

  if (!supabase) return <main className="page"><div className="config-card"><span className="eyebrow">CFHS ALUMNI ASSOCIATION</span><h1>Election Portal</h1><p>Connect the Supabase project by setting the two public environment variables in the setup guide.</p></div></main>;

  return <main className="page">
    <header className="topbar"><div className="brand"><a className="brand-logo" href="/cfhs-alumni-logo.jpg" download="CFHS-Alumni-Logo.jpg" aria-label="Download the CFHS Alumni Association logo"><img src="/cfhs-alumni-logo.jpg" alt="CFHS Alumni Association logo"/></a><div><span className="eyebrow">CHRISTIAN FOUNDATION HIGH SCHOOL</span><strong>Alumni Election Portal</strong></div></div><div className="top-actions"><button className="btn ghost small install-button" onClick={saveToPhone}>Save to phone</button>{session ? <><span className="signed-in">{profile?.full_name || session.user.phone || session.user.email}</span><button className="btn ghost small" onClick={logout}>Sign out</button></> : <span className="secure-label">Secure alumni access</span>}</div></header>
    <section className="hero"><div><span className="eyebrow light">OFFICIAL ELECTION PLATFORM</span><h1>One alumni community.<br/><em>One trusted voice.</em></h1><p>Register as an alumnus, submit your candidacy, and participate in the leadership election from wherever you are.</p><div className="hero-meta"><span>Hybrid election</span><span>All Commissioner-approved alumni</span><span>2-year leadership term</span></div></div><div className="hero-mark"><div className="orbit">CFHS</div><span>UNITY · SERVICE · LEADERSHIP</span></div></section>
    <nav className="tabs" aria-label="Portal sections">{[['home','Overview'],['register','Alumni registration'],['candidate','Candidate registration'],['vote','Voting'],['commissioner','Commissioner']].map(([id,label])=><button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}>{label}</button>)}</nav>
    <div className="content"><Notice type={noticeType}>{notice}</Notice>
      {tab==='home' && <div className="grid-main"><section className="panel intro"><span className="eyebrow">WELCOME</span><h2>Make your participation count.</h2><p>This portal supports alumni registration, candidate applications, online voting and the recording of ballots cast at the physical polling location. Every approved alumnus may vote once for each leadership position.</p><div className="steps"><div><b>01</b><span>Register your details and wait for Commissioner approval.</span></div><div><b>02</b><span>Sign in with your phone number and six-digit PIN.</span></div><div><b>03</b><span>Cast your vote online or at the physical poll.</span></div></div></section><aside className="panel status-panel"><span className="eyebrow">ELECTION STATUS</span><div className="status-pill"><i className={settings?.election_status==='voting'?'green':''}/>{(settings?.election_status||'registration').replace('_',' ')}</div><h3>{settings?.election_name || 'Christian Foundation High School Alumni Association Election'}</h3><p>Leadership term: <strong>{settings?.leadership_term_years || 2} years</strong></p><div className="status-rule"/><p className="muted">{settings?.election_status==='voting'?'Voting is open to approved alumni.':'Candidate and voter registration are being managed by the Election Commission.'}</p><button className="btn primary full" onClick={()=>setTab('register')}>Get started</button></aside><section className="panel positions"><span className="eyebrow">LEADERSHIP POSITIONS</span><h2>Positions being contested</h2><div className="position-grid">{POSITIONS.map((p,i)=><div className="position-item" key={p}><span>0{i+1}</span><b>{p}</b></div>)}</div></section><section className="panel candidates-preview"><span className="eyebrow">APPROVED CANDIDATES</span><h2>Meet the candidates</h2>{candidates.length?<div className="candidate-list">{candidates.slice(0,5).map(c=><div className="candidate-line" key={c.id}><div><b>{c.full_name}</b><span>{c.position}</span></div><span className="tag">Approved</span></div>)}</div>:<p className="muted">Approved candidates will appear here after the Election Commission reviews applications.</p>}</section></div>}
      {tab==='register' && <section className="panel form-panel"><div className="section-heading"><div><span className="eyebrow">ALUMNI ACCESS</span><h2>{authMode==='register'?'Alumni registration':'Member login'}</h2><p>{authMode==='register'?'Enter your details below. Your registration will be sent directly to the Election Commissioner for approval. No OTP or automatic verification is required.':'Sign in with the phone number and six-digit PIN you used when registering.'}</p></div><span className="step-badge">01 / 03</span></div>
        {!session ? <><div className="segmented"><button type="button" className={authMode==='register'?'selected':''} onClick={()=>{setAuthMode('register');tell('')}}>Register</button><button type="button" className={authMode==='login'?'selected':''} onClick={()=>{setAuthMode('login');tell('')}}>Member login</button></div>
          {authMode==='register' ? <form onSubmit={submitRegistration} className="form-grid"><Field label="Full name"><input required maxLength="120" value={registration.full_name} onChange={e=>setRegistration({...registration,full_name:e.target.value})} placeholder="Enter your full name"/></Field><Field label="Current address"><input required maxLength="250" value={registration.current_address} onChange={e=>setRegistration({...registration,current_address:e.target.value})} placeholder="Town, city, county, country"/></Field><Field label="Phone number (include country code)"><input required type="tel" inputMode="tel" value={registration.phone} onChange={e=>setRegistration({...registration,phone:e.target.value})} placeholder="+231 88XXXXXXX"/></Field><Field label="Year of graduation"><input required type="text" inputMode="numeric" maxLength="4" value={registration.graduation_year} onChange={e=>setRegistration({...registration,graduation_year:e.target.value.replace(/[^0-9]/g,'').slice(0,4)})} placeholder="e.g. 2015"/></Field><Field label="One classmate as reference"><input required maxLength="120" value={registration.classmate_reference} onChange={e=>setRegistration({...registration,classmate_reference:e.target.value})} placeholder="Enter the full name of one classmate"/></Field><Field label="Create six-digit PIN"><input required type="password" inputMode="numeric" autoComplete="new-password" maxLength="6" pattern="[0-9]{6}" value={registration.pin} onChange={e=>setRegistration({...registration,pin:e.target.value.replace(/[^0-9]/g,'').slice(0,6)})} placeholder="6 digits"/></Field><Field label="Confirm six-digit PIN"><input required type="password" inputMode="numeric" autoComplete="new-password" maxLength="6" pattern="[0-9]{6}" value={registration.pin_confirmation} onChange={e=>setRegistration({...registration,pin_confirmation:e.target.value.replace(/[^0-9]/g,'').slice(0,6)})} placeholder="Enter the same 6 digits"/></Field><div className="form-actions"><button className="btn primary" disabled={busy}>{busy?'Submitting registration…':'Submit alumni registration'}</button></div></form> : <form onSubmit={loginWithPin} className="form-grid"><Field label="Phone number (include country code)"><input required type="tel" inputMode="tel" value={loginForm.phone} onChange={e=>setLoginForm({...loginForm,phone:e.target.value})} placeholder="+231 88XXXXXXX"/></Field><Field label="Six-digit PIN"><input required type="password" inputMode="numeric" autoComplete="current-password" maxLength="6" pattern="[0-9]{6}" value={loginForm.pin} onChange={e=>setLoginForm({...loginForm,pin:e.target.value.replace(/[^0-9]/g,'').slice(0,6)})} placeholder="Enter your PIN"/></Field><div className="form-actions"><button className="btn primary" disabled={busy}>{busy?'Signing in…':'Sign in'}</button></div></form>}</> : <div className="signed-card"><div className="checkmark">✓</div><div><h3>{profile?.verification_status==='approved'?'Your alumni account is approved':profile?.verification_status==='rejected'?'Registration not approved':'Registration received'}</h3><p>{profile?.full_name || session.user.phone}</p><span className={`tag ${profile?.verification_status==='approved'?'good':'pending'}`}>{profile?.verification_status || 'Profile not submitted'}</span><p>{profile?.verification_status==='pending'?'The Election Commissioner will review your details. You can vote or apply for candidacy after approval.':''}</p></div><button className="btn ghost" onClick={()=>loadAll(session.user)}>Refresh status</button></div>}
        <div className="privacy-note"><b>Commissioner approval is the only verification step</b><p>Your registration details will be visible to the Election Commissioner for review. Only approved alumni can apply for candidacy or vote. Your six-digit PIN is securely handled by the authentication service and is not stored in your alumni profile.</p></div></section>}
      {tab==='candidate' && <section className="panel form-panel"><div className="section-heading"><div><span className="eyebrow">NOMINATIONS</span><h2>Candidate registration</h2><p>Submit your application for one of the six elected leadership positions.</p></div><span className="step-badge">02 / 03</span></div>{settings?.election_status!=='registration'?<Notice type="warning">Candidate applications are currently closed. The Election Commissioner controls the registration period.</Notice>:!session?<Notice type="warning">Register and wait for Commissioner approval before applying.</Notice>:profile?.verification_status!=='approved'?<Notice type="warning">Your alumni registration is currently {profile?.verification_status||'not submitted'}. Candidate applications open after the Election Commission approves your profile.</Notice>:<form onSubmit={submitCandidate} className="form-grid"><Field label="Position you are contesting"><select value={candidateForm.position} onChange={e=>setCandidateForm({...candidateForm,position:e.target.value})}>{POSITIONS.map(p=><option key={p}>{p}</option>)}</select></Field><Field label="Candidate statement"><textarea required rows="5" value={candidateForm.statement} onChange={e=>setCandidateForm({...candidateForm,statement:e.target.value})} placeholder="Briefly explain your vision and plans for the alumni association."/></Field><Field label="Qualifications and experience"><textarea rows="4" value={candidateForm.qualifications} onChange={e=>setCandidateForm({...candidateForm,qualifications:e.target.value})} placeholder="Relevant experience, service and qualifications."/></Field><div className="form-actions"><button className="btn primary" disabled={busy}>{busy?'Submitting…':'Submit candidacy'}</button></div></form>}</section>}
      {tab==='vote' && <section className="panel form-panel"><div className="section-heading"><div><span className="eyebrow">VOTING BOOTH</span><h2>Cast your vote</h2><p>Choose one approved candidate for each position. Your identity is kept separate from the stored ballot.</p></div><span className="step-badge">03 / 03</span></div>{settings?.election_status!=='voting'?<Notice type="warning">Online voting is not open at this time.</Notice>:!session?<Notice type="warning">Sign in with your approved alumni account to vote.</Notice>:profile?.verification_status!=='approved'?<Notice type="warning">Your alumni registration must be approved before you can vote.</Notice>:<form onSubmit={castOnlineVote} className="form-grid"><Field label="Leadership position"><select value={votePosition} onChange={e=>{setVotePosition(e.target.value);setVoteCandidate('')}}>{POSITIONS.map(p=><option key={p}>{p}</option>)}</select></Field><div className="ballot-list">{currentCandidates.map(c=><label className={`ballot-option ${voteCandidate===c.id?'chosen':''}`} key={c.id}><input type="radio" name="candidate" value={c.id} checked={voteCandidate===c.id} onChange={()=>setVoteCandidate(c.id)}/><span><b>{c.full_name}</b><small>{c.position}</small></span></label>)}</div>{!currentCandidates.length&&<p className="muted">No approved candidates are listed for this position yet.</p>}<div className="form-actions"><button className="btn primary" disabled={busy||!voteCandidate}>{busy?'Recording vote…':'Confirm vote for this position'}</button></div></form>}<div className="privacy-note"><b>One vote per position</b><p>Online votes and physical ballots use the same voter participation register. The system blocks a second vote for the same position, regardless of voting method.</p></div></section>}
      {tab==='commissioner' && <section className="panel form-panel"><div className="section-heading"><div><span className="eyebrow">ELECTION COMMISSION</span><h2>Commissioner dashboard</h2><p>Review alumni details and approve registrations, approve candidates, manage election status and record physical ballots.</p></div><span className="step-badge">ADMIN</span></div>{!session?<Notice type="warning">Commissioner sign-in is required.</Notice>:!isCommissioner?<Notice type="warning">This account does not yet have the Commissioner role. The designated Commissioner account must first be registered and then authorized by the project administrator.</Notice>:<><form className="status-control" onSubmit={updateElectionStatus}><Field label="Election status"><select value={statusChoice} onChange={e=>setStatusChoice(e.target.value)}><option value="registration">Registration</option><option value="voting">Voting open</option><option value="closed">Voting closed</option><option value="results_published">Results published</option></select></Field><button className="btn primary" disabled={busy}>Update election status</button></form><div className="admin-block"><h3>Alumni voter registrations</h3>{profiles.map(p=><div className="admin-row" key={p.user_id}><div><b>{p.full_name}</b><small>Phone: {p.phone} · Graduation year: {p.graduation_year||'Not provided'}</small><small>Address: {p.current_address||'Not provided'}</small><small>Classmate reference: {p.classmate_reference||'Not provided'}</small><small>Voter ID: {p.voter_id||'Not assigned'}</small></div><div className="admin-controls"><select defaultValue={p.verification_status} id={`v-${p.user_id}`}><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select><input id={`id-${p.user_id}`} defaultValue={p.voter_id||''} placeholder="Voter ID"/><button className="btn small" onClick={()=>commissionerUpdateVoter(p.user_id,document.getElementById(`v-${p.user_id}`).value,document.getElementById(`id-${p.user_id}`).value)}>Save</button></div></div>)}</div><div className="admin-block"><h3>Candidate applications</h3>{commissionerCandidates.map(c=><div className="admin-row" key={c.id}><div><b>{profiles.find(p=>p.user_id===c.user_id)?.full_name || 'Applicant'}</b><small>{c.position} · {c.statement}</small><small className="muted">{c.status}</small></div><div className="admin-controls"><button className="btn small" onClick={()=>commissionerUpdateCandidate(c.id,'approved')}>Approve</button><button className="btn small danger" onClick={()=>commissionerUpdateCandidate(c.id,'rejected')}>Reject</button></div></div>)}</div><div className="admin-block"><h3>Record a physical ballot</h3><form onSubmit={recordPhysicalVote} className="form-grid"><Field label="Alumni voter ID"><input required value={physicalVote.voter_id} onChange={e=>setPhysicalVote({...physicalVote,voter_id:e.target.value})}/></Field><Field label="Position"><select value={physicalVote.position} onChange={e=>setPhysicalVote({...physicalVote,position:e.target.value,candidate_id:''})}>{POSITIONS.map(p=><option key={p}>{p}</option>)}</select></Field><Field label="Candidate"><select required value={physicalVote.candidate_id} onChange={e=>setPhysicalVote({...physicalVote,candidate_id:e.target.value})}><option value="">Choose approved candidate</option>{physicalCandidates.map(c=><option key={c.id} value={c.id}>{c.full_name}</option>)}</select></Field><button className="btn primary" disabled={busy||!physicalVote.candidate_id}>Record physical vote</button></form></div><div className="admin-block"><h3>Published results</h3>{results.length?results.map((r,i)=><div className="result-row" key={`${r.position_name}-${r.candidate_id}-${i}`}><span>{r.position_name}</span><b>{r.vote_count} votes</b></div>):<p className="muted">Results appear here once published.</p>}</div></>}</section>}
    </div>
    <footer><span>Christian Foundation High School Alumni Association</span><span>Official Election Portal · Secure hybrid voting</span></footer>
    {loading&&<div className="loading"><span className="spinner"/> Loading election portal…</div>}
  </main>;
}
