/* global __firebase_config, __app_id, __initial_auth_token */

import React, { useState, useEffect, useRef, useCallback } from 'react';

import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut, GoogleAuthProvider, signInWithPopup, signInAnonymously, signInWithCustomToken } from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc, addDoc, onSnapshot, collection, updateDoc, deleteDoc, query, where } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage'; // Firebase Storage imports

// Lucide React for icons
import { Home, Users, Briefcase, BookOpen, Video, Calendar, Award, User, LogOut, MessageSquare, Lightbulb, Search, XCircle, ChevronDown, Book, GraduationCap, Building2, Mail, Phone, MapPin, Globe, FileText, FileUp, ClipboardList, Send, UserCheck, UserX, MessageCircle, Info } from 'lucide-react';


// Ensure these global variables are accessible at the top level
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

// Use the global __firebase_config if provided, otherwise fall back to the hardcoded config
const firebaseConfig = typeof __firebase_config !== 'undefined'
    ? JSON.parse(__firebase_config)
    : {
        apiKey: "AIzaSyCxSZvBinG4jT6N9QLSPt6ARk_UEosbASw",
        authDomain: "unitowork-58b29.firebaseapp.com",
        projectId: "unitowork-58b29",
        storageBucket: "unitowork-58b29.firebasestorage.app",
        messagingSenderId: "514046589",
        appId: "1:514046589:web:092a79e706ed45f9fb8f14"
    };

// Utility function to generate a placeholder image URL
const getPlaceholderImage = (text, width = 100, height = 100) => {
    return `https://placehold.co/${width}x${height}/A0D9F7/000000?text=${text}`;
};

// --- LoginPage Component ---
const LoginPage = React.memo(({ auth, db, appId, setUserId, setUserRole, showNotification, onLoginSuccess }) => {
    const [isRegistering, setIsRegistering] = useState(false);
    const [authEmail, setAuthEmail] = useState('');
    const [authPassword, setAuthPassword] = useState('');
    const [selectedRole, setSelectedRole] = useState('student');
    const [loading, setLoading] = useState(false);
    const [needsRoleSelection, setNeedsRoleSelection] = useState(false);
    // New state for extended registration fields
    const [companyDetails, setCompanyDetails] = useState({ name: '', shortDescription: '', websiteLink: '', services: '', branches: '', type: '', scale: '', location: '' });
    const [academicDetails, setAcademicDetails] = useState({ name: '', post: '', interestedAreas: '' });
    const [studentDetails, setStudentDetails] = useState({ name: '', age: '', degreeProgramName: '', studyingYear: '', interestedArea: '' });

    // Effect to check if user is logged in but needs role selection
    useEffect(() => {
        if (auth && auth.currentUser && !auth.currentUser.isAnonymous && db) {
            const checkRole = async () => {
                const userDocRef = doc(db, `artifacts/${appId}/users/${auth.currentUser.uid}/profile/data`);
                const userDocSnap = await getDoc(userDocRef);
                if (!userDocSnap.exists() || !userDocSnap.data().role) {
                    setNeedsRoleSelection(true);
                    showNotification('Please select your role to continue.', 'info');
                } else {
                    setNeedsRoleSelection(false);
                    onLoginSuccess(auth.currentUser.uid, userDocSnap.data().role);
                }
            };
            checkRole();
        } else if (auth && auth.currentUser && auth.currentUser.isAnonymous) {
            onLoginSuccess(auth.currentUser.uid, 'guest');
        }
    }, [auth, db, onLoginSuccess, showNotification]);

    const handleRegister = async (e) => {
        e.preventDefault();
        if (!auth || !db) { showNotification("Firebase not initialized.", 'error'); return; }
        if (!authEmail || !authPassword || !selectedRole) { showNotification("Please fill all registration fields.", 'warning'); return; }

        // Validate new fields based on role
        if (selectedRole === 'company' && (!companyDetails.name || !companyDetails.shortDescription || !companyDetails.services || !companyDetails.branches || !companyDetails.type || !companyDetails.location)) {
            showNotification("Please fill all required company details.", 'warning');
            return;
        }
        if (selectedRole === 'academic' && (!academicDetails.name || !academicDetails.post || !academicDetails.interestedAreas)) {
            showNotification("Please fill all required academic details.", 'warning');
            return;
        }
        if (selectedRole === 'student' && (!studentDetails.name || !studentDetails.age || !studentDetails.degreeProgramName || !studentDetails.studyingYear || !studentDetails.interestedArea)) {
            showNotification("Please fill all required student details.", 'warning');
            return;
        }

        setLoading(true);
        try {
            const userCredential = await createUserWithEmailAndPassword(auth, authEmail, authPassword);
            const user = userCredential.user;
            const userDocRef = doc(db, `artifacts/${appId}/users/${user.uid}/profile/data`);

            const userData = {
                email: user.email,
                role: selectedRole,
                createdAt: new Date().toISOString()
            };

            if (selectedRole === 'company') {
                userData.companyProfile = companyDetails;
                await setDoc(doc(db, `artifacts/${appId}/public/data/companyProfiles`, user.uid), companyDetails);
            } else if (selectedRole === 'academic') {
                userData.academicProfile = academicDetails;
            } else if (selectedRole === 'student') {
                userData.studentProfile = studentDetails;
            }

            await setDoc(userDocRef, userData);
            showNotification('Registration successful! Welcome to Uni2Work.', 'success');
            onLoginSuccess(user.uid, selectedRole);
        } catch (error) {
            console.error("Error registering:", error);
            if (error.code === 'auth/operation-not-allowed') {
                showNotification(`Registration failed: Email/Password sign-in is not enabled. Please enable it in Firebase Console > Authentication > Sign-in method.`, 'error');
            } else {
                showNotification(`Registration failed: ${error.message}`, 'error');
            }
        } finally { setLoading(false); }
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        if (!auth || !db) { showNotification("Firebase not initialized.", 'error'); return; }
        if (!authEmail || !authPassword) { showNotification("Please enter email and password.", 'warning'); return; }
        setLoading(true);
        try {
            const userCredential = await signInWithEmailAndPassword(auth, authEmail, authPassword);
            const user = userCredential.user;
            const userDocRef = doc(db, `artifacts/${appId}/users/${user.uid}/profile/data`);
            const userDocSnap = await getDoc(userDocRef);
            if (userDocSnap.exists()) {
                onLoginSuccess(user.uid, userDocSnap.data().role);
                setNeedsRoleSelection(false);
            } else {
                setNeedsRoleSelection(true);
                showNotification('Please select your role to continue.', 'info');
            }
        } catch (error) {
            console.error("Error logging in:", error);
            if (error.code === 'auth/operation-not-allowed') {
                showNotification(`Login failed: Email/Password sign-in is not enabled. Please enable it in Firebase Console > Authentication > Sign-in method.`, 'error');
            } else {
                showNotification(`Login failed: ${error.message}`, 'error');
            }
        } finally { setLoading(false); }
    };

    const handleGoogleSignIn = async () => {
        if (!auth || !db) { showNotification("Firebase not initialized.", 'error'); return; }
        setLoading(true);
        try {
            const provider = new GoogleAuthProvider();
            const result = await signInWithPopup(auth, provider);
            const user = result.user;
            const userDocRef = doc(db, `artifacts/${appId}/users/${user.uid}/profile/data`);
            const userDocSnap = await getDoc(userDocRef);
            if (!userDocSnap.exists()) {
                setNeedsRoleSelection(true);
                showNotification('Welcome! Please select your role.', 'info');
            } else {
                onLoginSuccess(user.uid, userDocSnap.data().role);
                setNeedsRoleSelection(false);
            }
        } catch (error) {
            console.error("Error with Google Sign-In:", error);
            if (error.code === 'auth/operation-not-allowed') {
                showNotification(`Google Sign-In failed: Google sign-in is not enabled. Please enable it in Firebase Console > Authentication > Sign-in method.`, 'error');
            } else {
                showNotification(`Google Sign-In failed: ${error.message}`, 'error');
            }
        } finally { setLoading(false); }
    };

    const handleGuestSignIn = async () => {
        if (!auth) { showNotification("Firebase not initialized.", 'error'); return; }
        setLoading(true);
        try {
            const userCredential = await signInAnonymously(auth);
            onLoginSuccess(userCredential.user.uid, 'guest');
            showNotification('Continuing as Guest.', 'info');
        } catch (error) {
            console.error("Error with Guest Sign-In:", error);
            if (error.code === 'auth/operation-not-allowed') {
                showNotification(`Guest sign-in failed: Anonymous sign-in is not enabled. Please enable it in Firebase Console > Authentication > Sign-in method.`, 'error');
            } else {
                showNotification(`Guest sign-in failed: ${error.message}`, 'error');
            }
        } finally { setLoading(false); }
    };

    const handleRoleSelectionSubmit = async (e) => {
        e.preventDefault();
        if (!auth || !db || !auth.currentUser || !selectedRole) {
            showNotification("Please select a role.", 'warning');
            return;
        }
        // Validate new fields based on role
        if (selectedRole === 'company' && (!companyDetails.name || !companyDetails.shortDescription || !companyDetails.services || !companyDetails.branches || !companyDetails.type || !companyDetails.location)) {
            showNotification("Please fill all required company details.", 'warning');
            return;
        }
        if (selectedRole === 'academic' && (!academicDetails.name || !academicDetails.post || !academicDetails.interestedAreas)) {
            showNotification("Please fill all required academic details.", 'warning');
            return;
        }
        if (selectedRole === 'student' && (!studentDetails.name || !studentDetails.age || !studentDetails.degreeProgramName || !studentDetails.studyingYear || !studentDetails.interestedArea)) {
            showNotification("Please fill all required student details.", 'warning');
            return;
        }

        setLoading(true);
        try {
            const userDocRef = doc(db, `artifacts/${appId}/users/${auth.currentUser.uid}/profile/data`);
            const userData = {
                email: auth.currentUser.email,
                role: selectedRole,
                createdAt: new Date().toISOString()
            };
            if (selectedRole === 'company') {
                userData.companyProfile = companyDetails;
                await setDoc(doc(db, `artifacts/${appId}/public/data/companyProfiles`, auth.currentUser.uid), companyDetails);
            } else if (selectedRole === 'academic') {
                userData.academicProfile = academicDetails;
            } else if (selectedRole === 'student') {
                userData.studentProfile = studentDetails;
            }
            await setDoc(userDocRef, userData, { merge: true });
            showNotification('Role set successfully! Welcome to Uni2Work.', 'success');
            onLoginSuccess(auth.currentUser.uid, selectedRole);
            setNeedsRoleSelection(false);
        } catch (error) {
            console.error("Error setting role:", error);
            showNotification(`Failed to set role: ${error.message}`, 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-100 to-purple-100 p-4 font-roboto">
            <div className="bg-white p-8 rounded-2xl shadow-2xl w-full max-w-md animate-scale-in">
                <h3 className="text-3xl font-bold text-blue-800 mb-6 text-center font-playfair">
                    {needsRoleSelection ? 'Select Your Role' : (isRegistering ? 'Register' : 'Sign In')}
                </h3>

                {needsRoleSelection || isRegistering ? (
                    <form onSubmit={needsRoleSelection ? handleRoleSelectionSubmit : handleRegister} className="space-y-4 max-h-[70vh] overflow-y-auto pr-2">
                        {isRegistering && (
                            <>
                                <div>
                                    <label htmlFor="authEmail" className="block text-gray-700 text-sm font-bold mb-2">Email</label>
                                    <input
                                        type="email"
                                        id="authEmail"
                                        className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                        value={authEmail}
                                        onChange={(e) => setAuthEmail(e.target.value)}
                                        required
                                    />
                                </div>
                                <div>
                                    <label htmlFor="authPassword" className="block text-gray-700 text-sm font-bold mb-2">Password</label>
                                    <input
                                        type="password"
                                        id="authPassword"
                                        className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                        value={authPassword}
                                        onChange={(e) => setAuthPassword(e.target.value)}
                                        required
                                    />
                                </div>
                            </>
                        )}
                        <div>
                            <label htmlFor="selectRole" className="block text-gray-700 text-sm font-bold mb-2">Select Your Role</label>
                            <select
                                id="selectRole"
                                className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                value={selectedRole}
                                onChange={(e) => setSelectedRole(e.target.value)}
                                required
                            >
                                <option value="student">Student</option>
                                <option value="academic">University Admin / Academic Staff</option>
                                <option value="company">Company / Industry Partner</option>
                            </select>
                        </div>
                        {selectedRole === 'company' && (
                            <div className="space-y-3 p-4 bg-gray-50 rounded-lg border border-gray-200">
                                <h4 className="text-lg font-semibold text-gray-800">Company Details</h4>
                                <div>
                                    <label htmlFor="companyName" className="block text-gray-700 text-sm font-bold mb-1">Company Name:</label>
                                    <input
                                        type="text"
                                        id="companyName"
                                        className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                        value={companyDetails.name}
                                        onChange={(e) => setCompanyDetails({ ...companyDetails, name: e.target.value })}
                                        required
                                    />
                                </div>
                                <div>
                                    <label htmlFor="shortDescription" className="block text-gray-700 text-sm font-bold mb-1">Short Description:</label>
                                    <textarea
                                        id="shortDescription"
                                        rows="2"
                                        className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                        value={companyDetails.shortDescription}
                                        onChange={(e) => setCompanyDetails({ ...companyDetails, shortDescription: e.target.value })}
                                        required
                                    />
                                </div>
                                <div>
                                    <label htmlFor="websiteLink" className="block text-gray-700 text-sm font-bold mb-1">Website Link (Optional):</label>
                                    <input
                                        type="url"
                                        id="websiteLink"
                                        className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                        value={companyDetails.websiteLink}
                                        onChange={(e) => setCompanyDetails({ ...companyDetails, websiteLink: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label htmlFor="companyServices" className="block text-gray-700 text-sm font-bold mb-1">Services Provided (brief):</label>
                                    <textarea
                                        id="companyServices"
                                        rows="3"
                                        className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                        value={companyDetails.services}
                                        onChange={(e) => setCompanyDetails({ ...companyDetails, services: e.target.value })}
                                        required
                                    />
                                </div>
                                <div>
                                    <label htmlFor="companyBranches" className="block text-gray-700 text-sm font-bold mb-1">Branches of Company (comma-separated):</label>
                                    <input
                                        type="text"
                                        id="companyBranches"
                                        className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                        value={companyDetails.branches}
                                        onChange={(e) => setCompanyDetails({ ...companyDetails, branches: e.target.value })}
                                        required
                                    />
                                </div>
                                <div>
                                    <label htmlFor="companyType" className="block text-gray-700 text-sm font-bold mb-1">Industry Type:</label>
                                    <input
                                        type="text"
                                        id="companyType"
                                        className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                        value={companyDetails.type}
                                        onChange={(e) => setCompanyDetails({ ...companyDetails, type: e.target.value })}
                                        required
                                    />
                                </div>
                                <div>
                                    <label htmlFor="companyScale" className="block text-gray-700 text-sm font-bold mb-1">Company Scale (e.g., Small, Medium, Large):</label>
                                    <input
                                        type="text"
                                        id="companyScale"
                                        className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                        value={companyDetails.scale}
                                        onChange={(e) => setCompanyDetails({ ...companyDetails, scale: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label htmlFor="companyLocation" className="block text-gray-700 text-sm font-bold mb-1">Headquarters Location:</label>
                                    <input
                                        type="text"
                                        id="companyLocation"
                                        className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                        value={companyDetails.location}
                                        onChange={(e) => setCompanyDetails({ ...companyDetails, location: e.target.value })}
                                        required
                                    />
                                </div>
                            </div>
                        )}
                        {selectedRole === 'academic' && (
                            <div className="space-y-3 p-4 bg-gray-50 rounded-lg border border-gray-200">
                                <h4 className="text-lg font-semibold text-gray-800">Academic Staff Details</h4>
                                <div>
                                    <label htmlFor="academicName" className="block text-gray-700 text-sm font-bold mb-1">Name:</label>
                                    <input
                                        type="text"
                                        id="academicName"
                                        className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                        value={academicDetails.name}
                                        onChange={(e) => setAcademicDetails({ ...academicDetails, name: e.target.value })}
                                        required
                                    />
                                </div>
                                <div>
                                    <label htmlFor="academicPost" className="block text-gray-700 text-sm font-bold mb-1">Post:</label>
                                    <input
                                        type="text"
                                        id="academicPost"
                                        className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                        value={academicDetails.post}
                                        onChange={(e) => setAcademicDetails({ ...academicDetails, post: e.target.value })}
                                        required
                                    />
                                </div>
                                <div>
                                    <label htmlFor="academicInterestedAreas" className="block text-gray-700 text-sm font-bold mb-1">Interested Areas (comma-separated):</label>
                                    <textarea
                                        id="academicInterestedAreas"
                                        rows="2"
                                        className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                        value={academicDetails.interestedAreas}
                                        onChange={(e) => setAcademicDetails({ ...academicDetails, interestedAreas: e.target.value })}
                                        required
                                    />
                                </div>
                            </div>
                        )}
                        {selectedRole === 'student' && (
                            <div className="space-y-3 p-4 bg-gray-50 rounded-lg border border-gray-200">
                                <h4 className="text-lg font-semibold text-gray-800">Student Details</h4>
                                <div>
                                    <label htmlFor="studentName" className="block text-gray-700 text-sm font-bold mb-1">Name:</label>
                                    <input
                                        type="text"
                                        id="studentName"
                                        className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                        value={studentDetails.name}
                                        onChange={(e) => setStudentDetails({ ...studentDetails, name: e.target.value })}
                                        required
                                    />
                                </div>
                                <div>
                                    <label htmlFor="studentAge" className="block text-gray-700 text-sm font-bold mb-1">Age:</label>
                                    <input
                                        type="number"
                                        id="studentAge"
                                        className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                        value={studentDetails.age}
                                        onChange={(e) => setStudentDetails({ ...studentDetails, age: e.target.value })}
                                        required
                                    />
                                </div>
                                <div>
                                    <label htmlFor="degreeProgramName" className="block text-gray-700 text-sm font-bold mb-1">Degree Program Name:</label>
                                    <input
                                        type="text"
                                        id="degreeProgramName"
                                        className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                        value={studentDetails.degreeProgramName}
                                        onChange={(e) => setStudentDetails({ ...studentDetails, degreeProgramName: e.target.value })}
                                        required
                                    />
                                </div>
                                <div>
                                    <label htmlFor="studyingYear" className="block text-gray-700 text-sm font-bold mb-1">Studying Year:</label>
                                    <input
                                        type="number"
                                        id="studyingYear"
                                        className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                        value={studentDetails.studyingYear}
                                        onChange={(e) => setStudentDetails({ ...studentDetails, studyingYear: e.target.value })}
                                        required
                                    />
                                </div>
                                <div>
                                    <label htmlFor="studentInterestedArea" className="block text-gray-700 text-sm font-bold mb-1">Interested Area (comma-separated):</label>
                                    <textarea
                                        id="studentInterestedArea"
                                        rows="2"
                                        className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                        value={studentDetails.interestedArea}
                                        onChange={(e) => setStudentDetails({ ...studentDetails, interestedArea: e.target.value })}
                                        required
                                    />
                                </div>
                            </div>
                        )}
                        <button
                            type="submit"
                            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline transition-colors duration-200 w-full font-montserrat"
                            disabled={loading}
                        >
                            {loading ? 'Saving...' : (needsRoleSelection ? 'Continue' : 'Register')}
                        </button>
                        {isRegistering && (
                            <button
                                type="button"
                                onClick={() => setIsRegistering(false)}
                                className="inline-block align-baseline font-bold text-sm text-blue-600 hover:text-blue-800 font-montserrat mt-2 w-full text-center"
                            >
                                Already have an account? Sign In
                            </button>
                        )}
                    </form>
                ) : (
                    <>
                        <form onSubmit={handleLogin} className="space-y-4">
                            <div>
                                <label htmlFor="authEmail" className="block text-gray-700 text-sm font-bold mb-2">Email</label>
                                <input
                                    type="email"
                                    id="authEmail"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={authEmail}
                                    onChange={(e) => setAuthEmail(e.target.value)}
                                    required
                                />
                            </div>
                            <div>
                                <label htmlFor="authPassword" className="block text-gray-700 text-sm font-bold mb-2">Password</label>
                                <input
                                    type="password"
                                    id="authPassword"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={authPassword}
                                    onChange={(e) => setAuthPassword(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="flex items-center justify-between mt-6">
                                <button
                                    type="submit"
                                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline transition-colors duration-200 font-montserrat"
                                    disabled={loading}
                                >
                                    {loading ? 'Signing In...' : 'Sign In'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsRegistering(true)}
                                    className="inline-block align-baseline font-bold text-sm text-blue-600 hover:text-blue-800 font-montserrat"
                                >
                                    Need an account? Register
                                </button>
                            </div>
                        </form>
                        <div className="mt-6 text-center space-y-3">
                            <p className="text-gray-600">Or continue with:</p>
                            <button
                                onClick={handleGoogleSignIn}
                                className="w-full bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-4 rounded-full flex items-center justify-center focus:outline-none focus:shadow-outline transition-colors duration-200 font-montserrat"
                                disabled={loading}
                            >
                                <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M12.24 10.27v2.4h6.66c-.28 1.62-1.12 2.97-2.43 3.92l-.08.07 1.94 1.5c1.45-1.34 2.4-3.31 2.4-5.74 0-.6-.06-1.17-.18-1.72H12.24z" fill="#4285F4"/><path d="M12.24 20c-2.95 0-5.46-1.55-6.86-3.8l-.08-.13-1.94 1.5c1.5 2.87 4.16 4.88 7.23 4.88 4.34 0 7.9-2.92 7.9-7.9 0-.52-.08-1.03-.2-1.52h-9.55v3.08h5.36c-.19 1.08-.75 2.01-1.6 2.68l-.08.07 1.94 1.5c1.17-1.08 1.94-2.58 1.94-4.25 0-.48-.06-.95-.16-1.4H12.24z" fill="#34A853"/><path d="M5.38 10.27c-.12-.36-.18-.74-.18-1.14s.06-.78.18-1.14l-.08-.14-1.94-1.5c-.25.68-.39 1.41-.39 2.18s.14 1.5.39 2.18l1.94 1.5z" fill="#FBBC05"/><path d="M12.24 4.04c1.55 0 2.94.64 3.94 1.6l1.77-1.77c-1.2-1.1-2.76-1.77-4.71-1.77-3.07 0-5.73 2.01-7.23 4.88l1.94 1.5c1.4-2.25 3.91-3.8 6.86-3.8z" fill="#EA4335"/></svg>
                                Sign In with Google
                            </button>
                            <button
                                onClick={handleGuestSignIn}
                                className="w-full bg-gray-600 hover:bg-gray-700 text-white font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline transition-colors duration-200 font-montserrat"
                                disabled={loading}
                            >
                                Continue as Guest
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
});


const AddJobModal = React.memo(({ showAddJobModal, setShowAddJobModal, newJob, setNewJob, handleAddJob, addJobModalRef, loading, editingJob, setEditingJob }) => {
    if (!showAddJobModal) return null;
    return (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-75 flex items-center justify-center z-50 p-4">
            <div ref={addJobModalRef} className="bg-white p-8 rounded-2xl shadow-2xl w-full max-w-md animate-scale-in">
                <h3 className="text-2xl font-bold text-blue-800 mb-6 text-center font-playfair">{editingJob ? 'Edit Job Listing' : 'Post a New Job Listing'}</h3>
                <form onSubmit={handleAddJob}>
                    <div className="mb-4">
                        <label htmlFor="jobTitle" className="block text-gray-700 text-sm font-bold mb-2">Job Title</label>
                        <input
                            type="text"
                            id="jobTitle"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={newJob.title}
                            onChange={(e) => setNewJob({ ...newJob, title: e.target.value })}
                            required
                        />
                    </div>
                    <div className="mb-4">
                        <label htmlFor="company" className="block text-gray-700 text-sm font-bold mb-2">Company</label>
                        <input
                            type="text"
                            id="company"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={newJob.company}
                            onChange={(e) => setNewJob({ ...newJob, company: e.target.value })}
                            required
                        />
                    </div>
                    <div className="mb-4">
                        <label htmlFor="location" className="block text-gray-700 text-sm font-bold mb-2">Location</label>
                        <input
                            type="text"
                            id="location"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={newJob.location}
                            onChange={(e) => setNewJob({ ...newJob, location: e.target.value })}
                            required
                        />
                    </div>
                    <div className="mb-6">
                        <label htmlFor="description" className="block text-gray-700 text-sm font-bold mb-2">Description</label>
                        <textarea
                            id="description"
                            rows="4"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={newJob.description}
                            onChange={(e) => setNewJob({ ...newJob, description: e.target.value })}
                            required
                        ></textarea>
                    </div>
                    <div className="flex items-center justify-between">
                        <button
                            type="submit"
                            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline transition-colors duration-200 font-montserrat"
                            disabled={loading}
                        >
                            {loading ? 'Processing...' : (editingJob ? 'Update Job' : 'Post Job')}
                        </button>
                        <button
                            type="button"
                            onClick={() => { setShowAddJobModal(false); setEditingJob(null); setNewJob({ title: '', company: '', location: '', description: '' }); }}
                            className="bg-gray-500 hover:bg-gray-600 text-white font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline transition-colors duration-200 font-montserrat"
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
});

const AddCourseModal = React.memo(({ showAddCourseModal, setShowAddCourseModal, newCourse, setNewCourse, handleAddCourse, addCourseModalRef, loading, editingCourse, setEditingCourse }) => {
    if (!showAddCourseModal) return null;
    return (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-75 flex items-center justify-center z-50 p-4">
            <div ref={addCourseModalRef} className="bg-white p-8 rounded-2xl shadow-2xl w-full max-w-md animate-scale-in">
                <h3 className="text-2xl font-bold text-blue-800 mb-6 text-center font-playfair">{editingCourse ? 'Edit Short Course' : 'Create New Short Course'}</h3>
                <form onSubmit={handleAddCourse}>
                    <div className="mb-4">
                        <label htmlFor="courseTitle" className="block text-gray-700 text-sm font-bold mb-2">Course Title</label>
                        <input
                            type="text"
                            id="courseTitle"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={newCourse.title}
                            onChange={(e) => setNewCourse({ ...newCourse, title: e.target.value })}
                            required
                        />
                    </div>
                    <div className="mb-4">
                        <label htmlFor="courseCompany" className="block text-gray-700 text-sm font-bold mb-2">Company Offering</label>
                        <input
                            type="text"
                            id="courseCompany"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={newCourse.company}
                            onChange={(e) => setNewCourse({ ...newCourse, company: e.target.value })}
                            required
                        />
                    </div>
                    <div className="mb-4">
                        <label htmlFor="courseDuration" className="block text-gray-700 text-sm font-bold mb-2">Duration (e.g., 4 Weeks)</label>
                        <input
                            type="text"
                            id="courseDuration"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={newCourse.duration}
                            onChange={(e) => setNewCourse({ ...newCourse, duration: e.target.value })}
                            required
                        />
                    </div>
                    <div className="mb-4">
                        <label htmlFor="courseMode" className="block text-gray-700 text-sm font-bold mb-2">Mode</label>
                        <select
                            id="courseMode"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={newCourse.mode}
                            onChange={(e) => setNewCourse({ ...newCourse, mode: e.target.value })}
                        >
                            <option>Online</option>
                            <option>In-person</option>
                            <option>Hybrid</option>
                        </select>
                    </div>
                    <div className="mb-4 flex items-center">
                        <input
                            type="checkbox"
                            id="courseCertificate"
                            className="mr-2 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                            checked={newCourse.certificate}
                            onChange={(e) => setNewCourse({ ...newCourse, certificate: e.target.checked })}
                        />
                        <label htmlFor="courseCertificate" className="text-gray-700 text-sm font-bold">Certificate Provided</label>
                    </div>
                    <div className="mb-6">
                        <label htmlFor="courseDescription" className="block text-gray-700 text-sm font-bold mb-2">Description</label>
                        <textarea
                            id="courseDescription"
                            rows="4"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={newCourse.description}
                            onChange={(e) => setNewCourse({ ...newCourse, description: e.target.value })}
                            required
                        ></textarea>
                    </div>
                    <div className="flex items-center justify-between">
                        <button
                            type="submit"
                            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline transition-colors duration-200 font-montserrat"
                            disabled={loading}
                        >
                            {loading ? 'Processing...' : (editingCourse ? 'Update Course' : 'Create Course')}
                        </button>
                        <button
                            type="button"
                            onClick={() => { setShowAddCourseModal(false); setEditingCourse(null); setNewCourse({ title: '', company: '', duration: '', mode: 'Online', certificate: true, description: '' }); }}
                            className="bg-gray-500 hover:bg-gray-600 text-white font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline transition-colors duration-200 font-montserrat"
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
});

const AddMeetingModal = React.memo(({ showAddMeetingModal, setShowAddMeetingModal, curriculumMeeting, setCurriculumMeeting, handleCurriculumSubmit, addMeetingModalRef, loading, editingMeeting, setEditingMeeting }) => {
    if (!showAddMeetingModal) return null;
    return (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-75 flex items-center justify-center z-50 p-4">
            <div ref={addMeetingModalRef} className="bg-white p-8 rounded-2xl shadow-2xl w-full max-w-md animate-scale-in">
                <h3 className="text-2xl font-bold text-blue-800 mb-6 text-center font-playfair">{editingMeeting ? 'Edit Meeting' : 'Schedule a New Meeting'}</h3>
                <form onSubmit={handleCurriculumSubmit} className="space-y-4">
                    <div>
                        <label htmlFor="meetingTitle" className="block text-gray-700 text-sm font-bold mb-2">Title:</label>
                        <input
                            type="text"
                            id="meetingTitle"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={curriculumMeeting.title}
                            onChange={(e) => setCurriculumMeeting({ ...curriculumMeeting, title: e.target.value })}
                            required
                        />
                    </div>
                    <div>
                        <label htmlFor="meetingDatetime" className="block text-gray-700 text-sm font-bold mb-2">Date & Time:</label>
                        <input
                            type="datetime-local"
                            id="meetingDatetime"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={curriculumMeeting.datetime}
                            onChange={(e) => setCurriculumMeeting({ ...curriculumMeeting, datetime: e.target.value })}
                            required
                        />
                    </div>
                    <div>
                        <label htmlFor="meetingType" className="block text-gray-700 text-sm font-bold mb-2">Meeting Type:</label>
                        <select
                            id="meetingType"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={curriculumMeeting.type}
                            onChange={(e) => setCurriculumMeeting({ ...curriculumMeeting, type: e.target.value })}
                        >
                            <option>Online</option>
                            <option>In-person</option>
                        </select>
                    </div>
                    <div>
                        <label htmlFor="meetingLocation" className="block text-gray-700 text-sm font-bold mb-2">Meeting Link/Location:</label>
                        <input
                            type="text"
                            id="meetingLocation"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            placeholder="Add meeting link or physical address"
                            value={curriculumMeeting.location}
                            onChange={(e) => setCurriculumMeeting({ ...curriculumMeeting, location: e.target.value })}
                            required
                        />
                    </div>
                    <div>
                        <label htmlFor="meetingParticipants" className="block text-gray-700 text-sm font-bold mb-2">Participants (Emails/Usernames, comma-separated):</label>
                        <input
                            type="text"
                            id="meetingParticipants"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            placeholder="e.g., john@example.com, jane_prof"
                            value={curriculumMeeting.participants}
                            onChange={(e) => setCurriculumMeeting({ ...curriculumMeeting, participants: e.target.value })}
                        />
                    </div>
                    <div>
                        <label htmlFor="meetingAgenda" className="block text-gray-700 text-sm font-bold mb-2">Agenda:</label>
                        <textarea
                            id="meetingAgenda"
                            rows="4"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={curriculumMeeting.agenda}
                            onChange={(e) => setCurriculumMeeting({ ...curriculumMeeting, agenda: e.target.value })}
                        ></textarea>
                    </div>
                    <button
                        type="submit"
                        className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline transition-colors duration-200 w-full font-montserrat"
                        disabled={loading}
                    >
                        {loading ? 'Processing...' : (editingMeeting ? 'Update Meeting' : 'Schedule Meeting')}
                    </button>
                    <button
                        type="button"
                        onClick={() => { setShowAddMeetingModal(false); setEditingMeeting(null); setCurriculumMeeting({ title: '', datetime: '', type: 'Online', location: '', participants: '', agenda: '' }); }}
                        className="bg-gray-500 hover:bg-gray-600 text-white font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline transition-colors duration-200 font-montserrat"
                    >
                        Cancel
                    </button>
                </form>
            </div>
        </div>
    );
});

const AddWorkshopModal = React.memo(({ showAddWorkshopModal, setShowAddWorkshopModal, newWorkshop, setNewWorkshop, handleAddWorkshop, addWorkshopModalRef, loading, editingWorkshop, setEditingWorkshop }) => {
    if (!showAddWorkshopModal) return null;
    return (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-75 flex items-center justify-center z-50 p-4">
            <div ref={addWorkshopModalRef} className="bg-white p-8 rounded-2xl shadow-2xl w-full max-w-md animate-scale-in">
                <h3 className="text-2xl font-bold text-blue-800 mb-6 text-center font-playfair">{editingWorkshop ? 'Edit Workshop' : 'Schedule New Workshop'}</h3>
                <form onSubmit={handleAddWorkshop} className="space-y-4">
                    <div>
                        <label htmlFor="workshopTitle" className="block text-gray-700 text-sm font-bold mb-2">Workshop Title:</label>
                        <input
                            type="text"
                            id="workshopTitle"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={newWorkshop.title}
                            onChange={(e) => setNewWorkshop({ ...newWorkshop, title: e.target.value })}
                            required
                        />
                    </div>
                    <div>
                        <label htmlFor="workshopDate" className="block text-gray-700 text-sm font-bold mb-2">Date:</label>
                        <input
                            type="date"
                            id="workshopDate"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={newWorkshop.date}
                            onChange={(e) => setNewWorkshop({ ...newWorkshop, date: e.target.value })}
                            required
                        />
                    </div>
                    <div>
                        <label htmlFor="workshopTime" className="block text-gray-700 text-sm font-bold mb-2">Time:</label>
                        <input
                            type="time"
                            id="workshopTime"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={newWorkshop.time}
                            onChange={(e) => setNewWorkshop({ ...newWorkshop, time: e.target.value })}
                            required
                        />
                    </div>
                    <div>
                        <label htmlFor="workshopSpeaker" className="block text-gray-700 text-sm font-bold mb-2">Speaker:</label>
                        <input
                            type="text"
                            id="workshopSpeaker"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={newWorkshop.speaker}
                            onChange={(e) => setNewWorkshop({ ...newWorkshop, speaker: e.target.value })}
                            required
                        />
                    </div>
                    <div>
                        <label htmlFor="workshopDescription" className="block text-gray-700 text-sm font-bold mb-2">Description:</label>
                        <textarea
                            id="workshopDescription"
                            rows="4"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={newWorkshop.description}
                            onChange={(e) => setNewWorkshop({ ...newWorkshop, description: e.target.value })}
                            required
                        ></textarea>
                    </div>
                    <div>
                        <label htmlFor="workshopVideoUrl" className="block text-gray-700 text-sm font-bold mb-2">Video URL (Optional, for recorded workshops):</label>
                        <input
                            type="url"
                            id="workshopVideoUrl"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={newWorkshop.videoUrl}
                            onChange={(e) => setNewWorkshop({ ...newWorkshop, videoUrl: e.target.value })}
                        />
                    </div>
                    <button
                        type="submit"
                        className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline transition-colors duration-200 w-full font-montserrat"
                        disabled={loading}
                    >
                        {loading ? 'Processing...' : (editingWorkshop ? 'Update Workshop' : 'Schedule Workshop')}
                    </button>
                    <button
                        type="button"
                        onClick={() => { setShowAddWorkshopModal(false); setEditingWorkshop(null); setNewWorkshop({ title: '', date: '', time: '', speaker: '', description: '', videoUrl: '' }); }}
                        className="bg-gray-500 hover:bg-gray-600 text-white font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline transition-colors duration-200 font-montserrat"
                    >
                        Cancel
                    </button>
                </form>
            </div>
        </div>
    );
});

const EditProfileModal = React.memo(({ showEditProfileModal, setShowEditProfileModal, userProfile, setUserProfile, handleUpdateProfile, editProfileModalRef, loading, profilePictureFile, setProfilePictureFile, userRole }) => {
    if (!showEditProfileModal || !userProfile) return null;

    const handleProfileChange = (e) => {
        const { name, value } = e.target;
        if (userRole === 'company' && name.startsWith('companyProfile.')) {
            const companyFieldName = name.split('.')[1];
            setUserProfile(prev => ({
                ...prev,
                companyProfile: {
                    ...prev.companyProfile,
                    [companyFieldName]: value
                }
            }));
        } else if (userRole === 'academic' && name.startsWith('academicProfile.')) {
            const academicFieldName = name.split('.')[1];
            setUserProfile(prev => ({
                ...prev,
                academicProfile: {
                    ...prev.academicProfile,
                    [academicFieldName]: value
                }
            }));
        } else if (userRole === 'student' && name.startsWith('studentProfile.')) {
            const studentFieldName = name.split('.')[1];
            setUserProfile(prev => ({
                ...prev,
                studentProfile: {
                    ...prev.studentProfile,
                    [studentFieldName]: value
                }
            }));
        } else {
            setUserProfile(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleFileChange = (e) => {
        setProfilePictureFile(e.target.files[0]);
    };

    return (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-75 flex items-center justify-center z-50 p-4">
            <div ref={editProfileModalRef} className="bg-white p-8 rounded-2xl shadow-2xl w-full max-w-md animate-scale-in max-h-[90vh] overflow-y-auto">
                <h3 className="text-2xl font-bold text-blue-800 mb-6 text-center font-playfair">Edit Your Profile</h3>
                <form onSubmit={handleUpdateProfile} className="space-y-4">
                    <div>
                        <label htmlFor="currentEmail" className="block text-gray-700 text-sm font-bold mb-2">Email (Read-only)</label>
                        <input
                            type="email"
                            id="currentEmail"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 bg-gray-100 cursor-not-allowed leading-tight font-montserrat"
                            value={userProfile.email || ''}
                            readOnly
                        />
                    </div>
                    <div>
                        <label htmlFor="currentRole" className="block text-gray-700 text-sm font-bold mb-2">Role (Read-only)</label>
                        <input
                            type="text"
                            id="currentRole"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 bg-gray-100 cursor-not-allowed leading-tight font-montserrat"
                            value={userProfile.role || ''}
                            readOnly
                        />
                    </div>
                    {userRole === 'company' && userProfile.companyProfile && (
                        <div className="space-y-3 p-4 bg-gray-50 rounded-lg border border-gray-200">
                            <h4 className="text-lg font-semibold text-gray-800">Company Details</h4>
                            <div>
                                <label htmlFor="companyProfile.name" className="block text-gray-700 text-sm font-bold mb-1">Company Name:</label>
                                <input
                                    type="text"
                                    id="companyProfile.name"
                                    name="companyProfile.name"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={userProfile.companyProfile.name || ''}
                                    onChange={handleProfileChange}
                                    required
                                />
                            </div>
                            <div>
                                <label htmlFor="companyProfile.shortDescription" className="block text-gray-700 text-sm font-bold mb-1">Short Description:</label>
                                <textarea
                                    id="companyProfile.shortDescription"
                                    name="companyProfile.shortDescription"
                                    rows="2"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={userProfile.companyProfile.shortDescription || ''}
                                    onChange={handleProfileChange}
                                    required
                                />
                            </div>
                            <div>
                                <label htmlFor="companyProfile.websiteLink" className="block text-gray-700 text-sm font-bold mb-1">Website Link (Optional):</label>
                                <input
                                    type="url"
                                    id="companyProfile.websiteLink"
                                    name="companyProfile.websiteLink"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={userProfile.companyProfile.websiteLink || ''}
                                    onChange={handleProfileChange}
                                />
                            </div>
                            <div>
                                <label htmlFor="companyProfile.services" className="block text-gray-700 text-sm font-bold mb-1">Services Provided:</label>
                                <textarea
                                    id="companyProfile.services"
                                    name="companyProfile.services"
                                    rows="3"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={userProfile.companyProfile.services || ''}
                                    onChange={handleProfileChange}
                                    required
                                />
                            </div>
                            <div>
                                <label htmlFor="companyProfile.branches" className="block text-gray-700 text-sm font-bold mb-1">Branches of Company (comma-separated):</label>
                                <input
                                    type="text"
                                    id="companyProfile.branches"
                                    name="companyProfile.branches"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={userProfile.companyProfile.branches || ''}
                                    onChange={handleProfileChange}
                                    required
                                />
                            </div>
                            <div>
                                <label htmlFor="companyProfile.type" className="block text-gray-700 text-sm font-bold mb-1">Industry Type:</label>
                                <input
                                    type="text"
                                    id="companyProfile.type"
                                    name="companyProfile.type"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={userProfile.companyProfile.type || ''}
                                    onChange={handleProfileChange}
                                    required
                                />
                            </div>
                            <div>
                                <label htmlFor="companyProfile.scale" className="block text-gray-700 text-sm font-bold mb-1">Company Scale:</label>
                                <input
                                    type="text"
                                    id="companyProfile.scale"
                                    name="companyProfile.scale"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={userProfile.companyProfile.scale || ''}
                                    onChange={handleProfileChange}
                                />
                            </div>
                            <div>
                                <label htmlFor="companyProfile.location" className="block text-gray-700 text-sm font-bold mb-1">Headquarters Location:</label>
                                <input
                                    type="text"
                                    id="companyProfile.location"
                                    name="companyProfile.location"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={userProfile.companyProfile.location || ''}
                                    onChange={handleProfileChange}
                                    required
                                />
                            </div>
                        </div>
                    )}
                    {userRole === 'academic' && userProfile.academicProfile && (
                        <div className="space-y-3 p-4 bg-gray-50 rounded-lg border border-gray-200">
                            <h4 className="text-lg font-semibold text-gray-800">Academic Staff Details</h4>
                            <div>
                                <label htmlFor="academicProfile.name" className="block text-gray-700 text-sm font-bold mb-1">Name:</label>
                                <input
                                    type="text"
                                    id="academicProfile.name"
                                    name="academicProfile.name"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={userProfile.academicProfile.name || ''}
                                    onChange={handleProfileChange}
                                    required
                                />
                            </div>
                            <div>
                                <label htmlFor="academicProfile.post" className="block text-gray-700 text-sm font-bold mb-1">Post:</label>
                                <input
                                    type="text"
                                    id="academicProfile.post"
                                    name="academicProfile.post"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={userProfile.academicProfile.post || ''}
                                    onChange={handleProfileChange}
                                    required
                                />
                            </div>
                            <div>
                                <label htmlFor="academicProfile.interestedAreas" className="block text-gray-700 text-sm font-bold mb-1">Interested Areas (comma-separated):</label>
                                <textarea
                                    id="academicProfile.interestedAreas"
                                    name="academicProfile.interestedAreas"
                                    rows="2"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={userProfile.academicProfile.interestedAreas || ''}
                                    onChange={handleProfileChange}
                                    required
                                />
                            </div>
                        </div>
                    )}
                    {userRole === 'student' && userProfile.studentProfile && (
                        <div className="space-y-3 p-4 bg-gray-50 rounded-lg border border-gray-200">
                            <h4 className="text-lg font-semibold text-gray-800">Student Details</h4>
                            <div>
                                <label htmlFor="studentProfile.name" className="block text-gray-700 text-sm font-bold mb-1">Name:</label>
                                <input
                                    type="text"
                                    id="studentProfile.name"
                                    name="studentProfile.name"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={userProfile.studentProfile.name || ''}
                                    onChange={handleProfileChange}
                                    required
                                />
                            </div>
                            <div>
                                <label htmlFor="studentProfile.age" className="block text-gray-700 text-sm font-bold mb-1">Age:</label>
                                <input
                                    type="number"
                                    id="studentProfile.age"
                                    name="studentProfile.age"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={userProfile.studentProfile.age || ''}
                                    onChange={handleProfileChange}
                                    required
                                />
                            </div>
                            <div>
                                <label htmlFor="studentProfile.degreeProgramName" className="block text-gray-700 text-sm font-bold mb-1">Degree Program Name:</label>
                                <input
                                    type="text"
                                    id="studentProfile.degreeProgramName"
                                    name="studentProfile.degreeProgramName"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={userProfile.studentProfile.degreeProgramName || ''}
                                    onChange={handleProfileChange}
                                    required
                                />
                            </div>
                            <div>
                                <label htmlFor="studentProfile.studyingYear" className="block text-gray-700 text-sm font-bold mb-1">Studying Year:</label>
                                <input
                                    type="number"
                                    id="studentProfile.studyingYear"
                                    name="studentProfile.studyingYear"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={userProfile.studentProfile.studyingYear || ''}
                                    onChange={handleProfileChange}
                                    required
                                />
                            </div>
                            <div>
                                <label htmlFor="studentProfile.interestedArea" className="block text-gray-700 text-sm font-bold mb-1">Interested Area (comma-separated):</label>
                                <textarea
                                    id="studentProfile.interestedArea"
                                    name="studentProfile.interestedArea"
                                    rows="2"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={userProfile.studentProfile.interestedArea || ''}
                                    onChange={handleProfileChange}
                                    required
                                />
                            </div>
                        </div>
                    )}
                    <div>
                        <label htmlFor="profilePicture" className="block text-gray-700 text-sm font-bold mb-2">Profile Picture (Optional)</label>
                        <input
                            type="file"
                            id="profilePicture"
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            accept="image/*"
                            onChange={handleFileChange}
                        />
                        {profilePictureFile && <p className="text-xs text-gray-500 mt-1">Selected: {profilePictureFile.name}</p>}
                        {userProfile.profilePictureUrl && !profilePictureFile && (
                            <img src={userProfile.profilePictureUrl} alt="Current Profile" className="w-20 h-20 rounded-full object-cover mt-2 border border-gray-200" />
                        )}
                    </div>
                    <div className="flex items-center justify-between">
                        <button
                            type="submit"
                            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline transition-colors duration-200 font-montserrat"
                            disabled={loading}
                        >
                            {loading ? 'Saving...' : 'Save Changes'}
                        </button>
                        <button
                            type="button"
                            onClick={() => { setShowEditProfileModal(false); setProfilePictureFile(null); }}
                            className="bg-gray-500 hover:bg-gray-600 text-white font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline transition-colors duration-200 font-montserrat"
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
});


const App = () => {
    // --- Firebase State ---
    const [db, setDb] = useState(null);
    const [auth, setAuth] = useState(null);
    const [storage, setStorage] = useState(null); // Firebase Storage state
    const [userId, setUserId] = useState(null);
    const [userRole, setUserRole] = useState(null);
    const [isFirebaseReady, setIsFirebaseReady] = useState(false);
    const [userProfile, setUserProfile] = useState(null);

    // --- UI State ---
    const [currentPage, setCurrentPage] = useState('home');
    const [loading, setLoading] = useState(true);
    const [notification, setNotification] = useState({ message: '', type: '' });
    const notificationTimeoutRef = useRef(null);

    // --- Modals & Forms State ---
    const [showAddJobModal, setShowAddJobModal] = useState(false);
    const [editingJob, setEditingJob] = useState(null);
    const [newJob, setNewJob] = useState({ title: '', company: '', location: '', description: '' });

    const [showAddCourseModal, setShowAddCourseModal] = useState(false);
    const [editingCourse, setEditingCourse] = useState(null);
    const [newCourse, setNewCourse] = useState({ title: '', company: '', duration: '', mode: 'Online', certificate: true, description: '' });

    const [showAddMeetingModal, setShowAddMeetingModal] = useState(false);
    const [editingMeeting, setEditingMeeting] = useState(null);
    const [curriculumMeeting, setCurriculumMeeting] = useState({
        title: '', datetime: '', type: 'Online', location: '', participants: '', agenda: ''
    });

    const [showAddWorkshopModal, setShowAddWorkshopModal] = useState(false); // New workshop modal state
    const [editingWorkshop, setEditingWorkshop] = useState(null);
    const [newWorkshop, setNewWorkshop] = useState({ title: '', date: '', time: '', speaker: '', description: '', videoUrl: '' });


    const [showEditProfileModal, setShowEditProfileModal] = useState(false);
    const [profilePictureFile, setProfilePictureFile] = useState(null);
    const [projectSubmission, setProjectSubmission] = useState({ studentName: '', email: '', projectTitle: '', description: '', projectFile: null, mentor: '' });


    // --- Data State ---
    const [jobListings, setJobListings] = useState([]);
    const [curriculumMeetings, setCurriculumMeetings] = useState([]);
    const [projectSubmissions, setProjectSubmissions] = useState([]);
    const [shortCourses, setShortCourses] = useState([]);
    const [workshops, setWorkshops] = useState([]); // Now fetched from Firestore
    const [companies, setCompanies] = useState([]);
    const [suggestions, setSuggestions] = useState([]); // New state for suggestions
    const [chatMessages, setChatMessages] = useState([]); // New state for chat messages
    const [chatMessageInput, setChatMessageInput] = useState('');
    const [isAnonymousChat, setIsAnonymousChat] = useState(false);
    const chatContainerRef = useRef(null);


    // --- Refs for Modals ---
    const addJobModalRef = useRef(null);
    const addCourseModalRef = useRef(null);
    const addMeetingModalRef = useRef(null);
    const addWorkshopModalRef = useRef(null); // Ref for new workshop modal
    const editProfileModalRef = useRef(null);


    // --- Utility: Show Notification ---
    const showNotification = useCallback((message, type = 'info') => {
        setNotification({ message, type });
        if (notificationTimeoutRef.current) {
            clearTimeout(notificationTimeoutRef.current);
        }
        notificationTimeoutRef.current = setTimeout(() => {
            setNotification({ message: '', type: '' });
        }, 5000);
    }, []);

    // --- Firebase Initialization & Auth Listener ---
    useEffect(() => {
        const initFirebase = async () => {
            try {
                const appInstance = initializeApp(firebaseConfig);
                const firestore = getFirestore(appInstance);
                const firebaseAuth = getAuth(appInstance);
                const firebaseStorage = getStorage(appInstance); // Initialize Firebase Storage

                setDb(firestore);
                setAuth(firebaseAuth);
                setStorage(firebaseStorage); // Set storage instance

                if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
                    await signInWithCustomToken(firebaseAuth, __initial_auth_token);
                } else {
                    await signInAnonymously(firebaseAuth);
                }

                const unsubscribeAuth = onAuthStateChanged(firebaseAuth, async (user) => {
                    if (user) {
                        setUserId(user.uid);
                        const userDocRef = doc(firestore, `artifacts/${appId}/users/${user.uid}/profile/data`);
                        const userDocSnap = await getDoc(userDocRef);

                        if (userDocSnap.exists()) {
                            const profileData = userDocSnap.data();
                            setUserProfile(profileData);
                            setUserRole(profileData.role || 'guest');
                            setCurrentPage('home');
                            showNotification(`Welcome back, ${profileData.role || 'Guest'}!`, 'success');
                        } else {
                            if (!user.isAnonymous) {
                                setUserRole(null);
                                setCurrentPage('login');
                                showNotification('Please select your role to continue.', 'info');
                            } else {
                                setUserRole('guest');
                                setCurrentPage('home');
                                showNotification('Welcome, Guest!', 'info');
                            }
                        }
                    } else {
                        setUserId(null);
                        setUserRole(null);
                        setUserProfile(null);
                        setCurrentPage('login');
                    }
                    setLoading(false);
                    setIsFirebaseReady(true);
                });

                return () => unsubscribeAuth();
            } catch (err) {
                console.error("Failed to initialize Firebase or sign in:", err);
                showNotification('Failed to initialize the application or sign in. Check console for details.', 'error');
                setLoading(false);
                setIsFirebaseReady(true);
            }
        };

        initFirebase();
    }, [showNotification]);

    const handleLoginSuccess = useCallback((uid, role) => {
        setUserId(uid);
        setUserRole(role);
        const fetchProfile = async () => {
            if (db && uid) {
                const userDocRef = doc(db, `artifacts/${appId}/users/${uid}/profile/data`);
                const userDocSnap = await getDoc(userDocRef);
                if (userDocSnap.exists()) {
                    setUserProfile(userDocSnap.data());
                }
            }
        };
        fetchProfile();
        setCurrentPage('home');
    }, [db]);

    // --- Data Fetching (Firestore Listeners) ---
    // Fetch Job Listings
    useEffect(() => {
        if (db && userId && isFirebaseReady) {
            const jobsCollectionRef = collection(db, `artifacts/${appId}/public/data/jobListings`);
            const unsubscribe = onSnapshot(jobsCollectionRef, (snapshot) => {
                const jobsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setJobListings(jobsData);
            }, (err) => {
                console.error("Error fetching job listings:", err);
                if (err.code === 'permission-denied') {
                    showNotification('Permission denied to load job listings. Check Firebase rules!', 'error');
                } else {
                    showNotification('Failed to load job listings.', 'error');
                }
            });
            return () => unsubscribe();
        }
    }, [db, userId, isFirebaseReady, showNotification]);

    // Fetch Short Courses
    useEffect(() => {
        if (db && userId && isFirebaseReady) {
            const coursesCollectionRef = collection(db, `artifacts/${appId}/public/data/shortCourses`);
            const unsubscribe = onSnapshot(coursesCollectionRef, (snapshot) => {
                const coursesData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setShortCourses(coursesData);
            }, (err) => {
                console.error("Error fetching short courses:", err);
                if (err.code === 'permission-denied') {
                    showNotification('Permission denied to load short courses. Check Firebase rules!', 'error');
                } else {
                    showNotification('Failed to load short courses.', 'error');
                }
            });
            return () => unsubscribe();
        }
    }, [db, userId, isFirebaseReady, showNotification]);

    // Fetch Curriculum Meetings
    useEffect(() => {
        if (db && userId && isFirebaseReady) {
            const meetingsCollectionRef = collection(db, `artifacts/${appId}/public/data/curriculumMeetings`);
            const unsubscribe = onSnapshot(meetingsCollectionRef, (snapshot) => {
                const meetingsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setCurriculumMeetings(meetingsData);
            }, (err) => {
                console.error("Error fetching curriculum meetings:", err);
                if (err.code === 'permission-denied') {
                    showNotification('Permission denied to load curriculum meetings. Check Firebase rules!', 'error');
                } else {
                    showNotification('Failed to load curriculum meetings.', 'error');
                }
            });
            return () => unsubscribe();
        }
    }, [db, userId, isFirebaseReady, showNotification]);

    // Fetch Project Submissions
    useEffect(() => {
        if (db && userId && isFirebaseReady) {
            const projectsCollectionRef = collection(db, `artifacts/${appId}/public/data/projectSubmissions`);
            const unsubscribe = onSnapshot(projectsCollectionRef, (snapshot) => {
                const projectsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setProjectSubmissions(projectsData);
            }, (err) => {
                console.error("Error fetching project submissions:", err);
                if (err.code === 'permission-denied') {
                    showNotification('Permission denied to load project submissions. Check Firebase rules!', 'error');
                } else {
                    showNotification('Failed to load project submissions.', 'error');
                }
            });
            return () => unsubscribe();
        }
    }, [db, userId, isFirebaseReady, showNotification]);

    // Fetch Company Profiles for browsing
    useEffect(() => {
        if (db && userId && isFirebaseReady) {
            const companiesCollectionRef = collection(db, `artifacts/${appId}/public/data/companyProfiles`);
            const unsubscribe = onSnapshot(companiesCollectionRef, (snapshot) => {
                const companyProfiles = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data(),
                    userId: doc.id,
                    profilePictureUrl: doc.data().profilePictureUrl || getPlaceholderImage(doc.data().name.substring(0,1).toUpperCase(), 60, 60)
                }));
                setCompanies(companyProfiles);
            }, (err) => {
                console.error("Error fetching company profiles:", err);
                showNotification('Failed to load company profiles.', 'error');
            });
            return () => unsubscribe();
        }
    }, [db, userId, isFirebaseReady, showNotification]);

    // Fetch Workshops (Now from Firestore)
    useEffect(() => {
        if (db && userId && isFirebaseReady) {
            const workshopsCollectionRef = collection(db, `artifacts/${appId}/public/data/workshops`);
            const unsubscribe = onSnapshot(workshopsCollectionRef, (snapshot) => {
                const workshopsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setWorkshops(workshopsData);
            }, (err) => {
                console.error("Error fetching workshops:", err);
                showNotification('Failed to load workshops.', 'error');
            });
            return () => unsubscribe();
        }
    }, [db, userId, isFirebaseReady, showNotification]);

    // Fetch Suggestions
    useEffect(() => {
        if (db && userId && isFirebaseReady) {
            const suggestionsCollectionRef = collection(db, `artifacts/${appId}/public/data/suggestions`);
            const unsubscribe = onSnapshot(suggestionsCollectionRef, (snapshot) => {
                const suggestionsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setSuggestions(suggestionsData);
            }, (err) => {
                console.error("Error fetching suggestions:", err);
                showNotification('Failed to load suggestions.', 'error');
            });
            return () => unsubscribe();
        }
    }, [db, userId, isFirebaseReady, showNotification]);

    // Fetch Chat Messages
    useEffect(() => {
        if (db && userId && isFirebaseReady) {
            const chatCollectionRef = collection(db, `artifacts/${appId}/public/data/chatMessages`);
            // Order by timestamp to get messages in chronological order
            const q = query(chatCollectionRef); // Firestore query for ordering is not supported in this environment, so sorting in memory
            const unsubscribe = onSnapshot(q, (snapshot) => {
                const messagesData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                // Sort messages by timestamp client-side
                messagesData.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
                setChatMessages(messagesData);
            }, (err) => {
                console.error("Error fetching chat messages:", err);
                showNotification('Failed to load chat messages.', 'error');
            });
            return () => unsubscribe();
        }
    }, [db, userId, isFirebaseReady, showNotification]);

    // Scroll chat to bottom on new message
    useEffect(() => {
        if (chatContainerRef.current) {
            chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
        }
    }, [chatMessages]);


    // --- Auth Handlers ---
    const handleLogout = async () => {
        if (auth) {
            try {
                await signOut(auth);
            } catch (err) {
                console.error("Error signing out:", err);
                showNotification("Failed to sign out.", 'error');
            }
        }
    };

    // --- CRUD Operations ---

    // Jobs CRUD
    const handleAddJob = useCallback(async (e) => {
        e.preventDefault();
        if (!db || !userId || userRole !== 'company') {
            showNotification("You must be a company to post jobs and be logged in.", 'error');
            return;
        }
        if (!newJob.title || !newJob.company || !newJob.location || !newJob.description) {
            showNotification("All fields are required to add a job.", 'warning');
            return;
        }
        setLoading(true);
        try {
            const jobsCollectionRef = collection(db, `artifacts/${appId}/public/data/jobListings`);
            if (editingJob) {
                await updateDoc(doc(jobsCollectionRef, editingJob.id), {
                    ...newJob,
                    timestamp: new Date().toISOString()
                });
                showNotification('Job listing updated successfully!', 'success');
            } else {
                await addDoc(jobsCollectionRef, {
                    ...newJob,
                    postedBy: userId,
                    timestamp: new Date().toISOString()
                });
                showNotification('Job listing added successfully!', 'success');
            }
            setNewJob({ title: '', company: '', location: '', description: '' });
            setEditingJob(null);
            setShowAddJobModal(false);
        } catch (err) {
            console.error("Error adding/updating job:", err);
            showNotification("Failed to add/update job listing.", 'error');
        } finally {
            setLoading(false);
        }
    }, [db, userId, userRole, newJob, editingJob, showNotification]);

    const handleDeleteJob = useCallback(async (jobId) => {
        if (!db || !userId || userRole !== 'company') {
            showNotification("You must be a company to delete jobs.", 'error');
            return;
        }
        // Using custom modal for confirmation
        if (!window.confirm("Are you sure you want to delete this job listing?")) return;
        setLoading(true);
        try {
            await deleteDoc(doc(db, `artifacts/${appId}/public/data/jobListings`, jobId));
            showNotification('Job listing deleted successfully!', 'success');
        } catch (err) {
            console.error("Error deleting job:", err);
            showNotification("Failed to delete job listing.", 'error');
        } finally {
            setLoading(false);
        }
    }, [db, userId, userRole, showNotification]);

    const handleEditJobClick = useCallback((job) => {
        setEditingJob(job);
        setNewJob({ title: job.title, company: job.company, location: job.location, description: job.description });
        setShowAddJobModal(true);
    }, []);

    // Short Courses CRUD
    const handleAddCourse = useCallback(async (e) => {
        e.preventDefault();
        if (!db || !userId || userRole !== 'company') {
            showNotification("You must be a company to add courses.", 'error');
            return;
        }
        if (!newCourse.title || !newCourse.company || !newCourse.duration || !newCourse.description) {
            showNotification("All course fields are required.", 'warning');
            return;
        }
        setLoading(true);
        try {
            const coursesCollectionRef = collection(db, `artifacts/${appId}/public/data/shortCourses`);
            if (editingCourse) {
                await updateDoc(doc(coursesCollectionRef, editingCourse.id), {
                    ...newCourse,
                    updatedAt: new Date().toISOString()
                });
                showNotification('Course updated successfully!', 'success');
            } else {
                await addDoc(coursesCollectionRef, {
                    ...newCourse,
                    postedBy: userId,
                    companyId: userId,
                    createdAt: new Date().toISOString()
                });
                showNotification('Course added successfully!', 'success');
            }
            setNewCourse({ title: '', company: '', duration: '', mode: 'Online', certificate: true, description: '' });
            setEditingCourse(null);
            setShowAddCourseModal(false);
        } catch (err) {
            console.error("Error adding/updating course:", err);
            showNotification("Failed to add/update course.", 'error');
        } finally {
            setLoading(false);
        }
    }, [db, userId, userRole, newCourse, editingCourse, showNotification]);

    const handleDeleteCourse = useCallback(async (courseId) => {
        if (!db || !userId || userRole !== 'company') {
            showNotification("You must be a company to delete courses.", 'error');
            return;
        }
        if (!window.confirm("Are you sure you want to delete this course?")) return;
        setLoading(true);
        try {
            await deleteDoc(doc(db, `artifacts/${appId}/public/data/shortCourses`, courseId));
            showNotification('Course deleted successfully!', 'success');
        } catch (err) {
            console.error("Error deleting course:", err);
            showNotification("Failed to delete course.", 'error');
        } finally {
            setLoading(false);
        }
    }, [db, userId, userRole, showNotification]);

    const handleEditCourseClick = useCallback((course) => {
        setEditingCourse(course);
        setNewCourse({
            title: course.title,
            company: course.company,
            duration: course.duration,
            mode: course.mode,
            certificate: course.certificate,
            description: course.description
        });
        setShowAddCourseModal(true);
    }, []);


    // Curriculum Meetings CRUD
    const handleCurriculumSubmit = useCallback(async (e) => {
        e.preventDefault();
        if (!db || !userId || !(userRole === 'academic' || userRole === 'company')) {
            showNotification("Only academic or company users can schedule meetings.", 'error');
            return;
        }
        if (!curriculumMeeting.title || !curriculumMeeting.datetime || !curriculumMeeting.location) {
            showNotification("Title, Date & Time, and Location are required for curriculum meetings.", 'warning');
            return;
        }
        setLoading(true);
        try {
            const meetingsCollectionRef = collection(db, `artifacts/${appId}/public/data/curriculumMeetings`);
            if (editingMeeting) {
                await updateDoc(doc(meetingsCollectionRef, editingMeeting.id), {
                    ...curriculumMeeting,
                    updatedAt: new Date().toISOString()
                });
                showNotification("Curriculum Meeting Updated Successfully!", 'success');
            } else {
                await addDoc(meetingsCollectionRef, {
                    ...curriculumMeeting,
                    scheduledBy: userId,
                    timestamp: new Date().toISOString()
                });
                showNotification("Curriculum Meeting Scheduled Successfully!", 'success');
            }
            setCurriculumMeeting({ title: '', datetime: '', type: 'Online', location: '', participants: '', agenda: '' });
            setEditingMeeting(null);
            setShowAddMeetingModal(false);
        } catch (err) {
            console.error("Error scheduling/updating meeting:", err);
            showNotification("Failed to schedule/update meeting.", 'error');
        } finally {
            setLoading(false);
        }
    }, [db, userId, userRole, curriculumMeeting, editingMeeting, showNotification]);

    const handleDeleteMeeting = useCallback(async (meetingId) => {
        if (!db || !userId || !(userRole === 'academic' || userRole === 'company')) {
            showNotification("You must be an academic or company user to delete meetings.", 'error');
            return;
        }
        if (!window.confirm("Are you sure you want to delete this meeting?")) return;
        setLoading(true);
        try {
            await deleteDoc(doc(db, `artifacts/${appId}/public/data/curriculumMeetings`, meetingId));
            showNotification('Meeting deleted successfully!', 'success');
        } catch (err) {
            console.error("Error deleting meeting:", err);
            showNotification("Failed to delete meeting.", 'error');
        } finally {
            setLoading(false);
        }
    }, [db, userId, userRole, showNotification]);

    const handleEditMeetingClick = useCallback((meeting) => {
        setEditingMeeting(meeting);
        setCurriculumMeeting({
            title: meeting.title,
            datetime: meeting.datetime,
            type: meeting.type,
            location: meeting.location,
            participants: meeting.participants,
            agenda: meeting.agenda
        });
        setShowAddMeetingModal(true);
    }, []);

    // Workshops CRUD (New)
    const handleAddWorkshop = useCallback(async (e) => {
        e.preventDefault();
        if (!db || !userId || userRole !== 'company') {
            showNotification("You must be a company to schedule workshops.", 'error');
            return;
        }
        if (!newWorkshop.title || !newWorkshop.date || !newWorkshop.time || !newWorkshop.speaker || !newWorkshop.description) {
            showNotification("All workshop fields are required.", 'warning');
            return;
        }
        setLoading(true);
        try {
            const workshopsCollectionRef = collection(db, `artifacts/${appId}/public/data/workshops`);
            if (editingWorkshop) {
                await updateDoc(doc(workshopsCollectionRef, editingWorkshop.id), {
                    ...newWorkshop,
                    updatedAt: new Date().toISOString()
                });
                showNotification('Workshop updated successfully!', 'success');
            } else {
                await addDoc(workshopsCollectionRef, {
                    ...newWorkshop,
                    scheduledBy: userId,
                    companyId: userId, // Link workshop to company user ID
                    createdAt: new Date().toISOString()
                });
                showNotification('Workshop scheduled successfully!', 'success');
            }
            setNewWorkshop({ title: '', date: '', time: '', speaker: '', description: '', videoUrl: '' });
            setEditingWorkshop(null);
            setShowAddWorkshopModal(false);
        } catch (err) {
            console.error("Error scheduling/updating workshop:", err);
            showNotification("Failed to schedule/update workshop.", 'error');
        } finally {
            setLoading(false);
        }
    }, [db, userId, userRole, newWorkshop, editingWorkshop, showNotification]);

    const handleDeleteWorkshop = useCallback(async (workshopId) => {
        if (!db || !userId || userRole !== 'company') {
            showNotification("You must be a company to delete workshops.", 'error');
            return;
        }
        if (!window.confirm("Are you sure you want to delete this workshop?")) return;
        setLoading(true);
        try {
            await deleteDoc(doc(db, `artifacts/${appId}/public/data/workshops`, workshopId));
            showNotification('Workshop deleted successfully!', 'success');
        } catch (err) {
            console.error("Error deleting workshop:", err);
            showNotification("Failed to delete workshop.", 'error');
        } finally {
            setLoading(false);
        }
    }, [db, userId, userRole, showNotification]);

    const handleEditWorkshopClick = useCallback((workshop) => {
        setEditingWorkshop(workshop);
        setNewWorkshop({
            title: workshop.title,
            date: workshop.date,
            time: workshop.time,
            speaker: workshop.speaker,
            description: workshop.description,
            videoUrl: workshop.videoUrl
        });
        setShowAddWorkshopModal(true);
    }, []);


    // Project Submission CRUD (with actual file upload to Storage)
    const handleProjectSubmit = useCallback(async (e) => {
        e.preventDefault();
        if (!db || !userId || userRole !== 'student' || !storage) {
            showNotification("Only students can submit projects and Firebase Storage must be initialized.", 'error');
            return;
        }
        if (!projectSubmission.studentName || !projectSubmission.email || !projectSubmission.projectTitle || !projectSubmission.projectFile) {
            showNotification("All fields including project file are required for project submission.", 'warning');
            return;
        }
        setLoading(true);
        try {
            let fileDownloadUrl = '';
            if (projectSubmission.projectFile) {
                const fileRef = ref(storage, `artifacts/${appId}/projectSubmissions/${userId}/${projectSubmission.projectFile.name}`);
                const snapshot = await uploadBytes(fileRef, projectSubmission.projectFile);
                fileDownloadUrl = await getDownloadURL(snapshot.ref);
                showNotification("Project file uploaded successfully!", "success");
            }

            const projectsCollectionRef = collection(db, `artifacts/${appId}/public/data/projectSubmissions`);
            await addDoc(projectsCollectionRef, {
                studentName: projectSubmission.studentName,
                email: projectSubmission.email,
                projectTitle: projectSubmission.projectTitle,
                description: projectSubmission.description,
                fileName: projectSubmission.projectFile.name,
                fileUrl: fileDownloadUrl, // Store the download URL
                mentor: projectSubmission.mentor,
                submittedBy: userId,
                timestamp: new Date().toISOString(),
                status: 'Pending Review'
            });
            showNotification("Project Submitted Successfully!", 'success');
            setProjectSubmission({ studentName: '', email: '', projectTitle: '', description: '', projectFile: null, mentor: '' });
        } catch (err) {
            console.error("Error submitting project:", err);
            showNotification(`Failed to submit project: ${err.message}`, 'error');
        } finally {
            setLoading(false);
        }
    }, [db, userId, userRole, projectSubmission, storage, showNotification]);

    // Profile Management (with actual profile picture upload to Storage)
    const handleUpdateProfile = useCallback(async (e) => {
        e.preventDefault();
        if (!db || !userId || !userProfile || !storage) {
            showNotification("User profile not loaded or Firebase Storage not initialized.", 'error');
            return;
        }
        setLoading(true);
        try {
            const userDocRef = doc(db, `artifacts/${appId}/users/${userId}/profile/data`);
            const updatedData = { ...userProfile };

            if (profilePictureFile) {
                const profilePicRef = ref(storage, `artifacts/${appId}/profilePictures/${userId}/${profilePictureFile.name}`);
                const snapshot = await uploadBytes(profilePicRef, profilePictureFile);
                const downloadUrl = await getDownloadURL(snapshot.ref);
                updatedData.profilePictureUrl = downloadUrl;
                showNotification("Profile picture uploaded successfully!", "success");
            }

            if (userRole === 'company' && userProfile.companyProfile) {
                updatedData.companyProfile = { ...userProfile.companyProfile };
                await updateDoc(doc(db, `artifacts/${appId}/public/data/companyProfiles`, userId), updatedData.companyProfile);
            }

            await setDoc(userDocRef, updatedData, { merge: true });
            showNotification('Profile updated successfully!', 'success');
            setShowEditProfileModal(false);
            setProfilePictureFile(null);
        } catch (err) {
            console.error("Error updating profile:", err);
            showNotification(`Failed to update profile: ${err.message}`, 'error');
        } finally {
            setLoading(false);
        }
    }, [db, userId, userRole, userProfile, profilePictureFile, storage, showNotification]);

    // Suggestions CRUD (New)
    const handleSubmitSuggestion = useCallback(async (suggestionText) => {
        if (!db || !userId) {
            showNotification("Please log in to submit a suggestion.", 'error');
            return;
        }
        if (!suggestionText.trim()) {
            showNotification("Suggestion cannot be empty.", 'warning');
            return;
        }
        setLoading(true);
        try {
            await addDoc(collection(db, `artifacts/${appId}/public/data/suggestions`), {
                userId: userId,
                userName: userProfile?.studentProfile?.name || userProfile?.academicProfile?.name || userProfile?.companyProfile?.name || 'Anonymous User',
                userRole: userRole,
                suggestion: suggestionText,
                timestamp: new Date().toISOString()
            });
            showNotification('Suggestion submitted successfully!', 'success');
        } catch (err) {
            console.error("Error submitting suggestion:", err);
            showNotification("Failed to submit suggestion.", 'error');
        } finally {
            setLoading(false);
        }
    }, [db, userId, userRole, userProfile, showNotification]);

    // Chat Functionality (New)
    const handleSendMessage = useCallback(async (e) => {
        e.preventDefault();
        if (!db || !userId) {
            showNotification("Please log in to send messages.", 'error');
            return;
        }
        if (!chatMessageInput.trim()) {
            showNotification("Message cannot be empty.", 'warning');
            return;
        }
        setLoading(true);
        try {
            const senderName = isAnonymousChat ? 'Anonymous' : (userProfile?.studentProfile?.name || userProfile?.academicProfile?.name || userProfile?.companyProfile?.name || 'Unknown User');
            const senderRole = isAnonymousChat ? 'anonymous' : userRole;

            await addDoc(collection(db, `artifacts/${appId}/public/data/chatMessages`), {
                senderId: userId,
                senderName: senderName,
                senderRole: senderRole,
                message: chatMessageInput,
                timestamp: new Date().toISOString()
            });
            setChatMessageInput('');
            showNotification('Message sent!', 'success');
        } catch (err) {
            console.error("Error sending message:", err);
            showNotification("Failed to send message.", 'error');
        } finally {
            setLoading(false);
        }
    }, [db, userId, userRole, userProfile, chatMessageInput, isAnonymousChat, showNotification]);


    // --- Handle Outside Clicks for Modals ---
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (addJobModalRef.current && !addJobModalRef.current.contains(event.target)) {
                setShowAddJobModal(false);
                setEditingJob(null);
                setNewJob({ title: '', company: '', location: '', description: '' });
            }
            if (addCourseModalRef.current && !addCourseModalRef.current.contains(event.target)) {
                setShowAddCourseModal(false);
                setEditingCourse(null);
                setNewCourse({ title: '', company: '', duration: '', mode: 'Online', certificate: true, description: '' });
            }
            if (addMeetingModalRef.current && !addMeetingModalRef.current.contains(event.target)) {
                setShowAddMeetingModal(false);
                setEditingMeeting(null);
                setCurriculumMeeting({ title: '', datetime: '', type: 'Online', location: '', participants: '', agenda: '' });
            }
            if (addWorkshopModalRef.current && !addWorkshopModalRef.current.contains(event.target)) {
                setShowAddWorkshopModal(false);
                setEditingWorkshop(null);
                setNewWorkshop({ title: '', date: '', time: '', speaker: '', description: '', videoUrl: '' });
            }
            if (editProfileModalRef.current && !editProfileModalRef.current.contains(event.target)) {
                setShowEditProfileModal(false);
                setProfilePictureFile(null);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    // --- Components ---
    const NotificationToast = ({ message, type }) => {
        if (!message) return null;
        let bgColor = 'bg-blue-500';
        if (type === 'success') bgColor = 'bg-green-500';
        if (type === 'error') bgColor = 'bg-red-500';
        if (type === 'warning') bgColor = 'bg-yellow-500';
        return (
            <div className={`fixed bottom-4 right-4 p-4 rounded-lg text-white shadow-lg z-50 animate-fade-in ${bgColor}`}>
                {message}
            </div>
        );
    };

    const Header = () => {
        const [isFeaturesDropdownOpen, setIsFeaturesDropdownOpen] = useState(false);
        const dropdownRef = useRef(null);

        useEffect(() => {
            const handleClickOutside = (event) => {
                if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                    setIsFeaturesDropdownOpen(false);
                }
            };
            document.addEventListener("mousedown", handleClickOutside);
            return () => {
                document.removeEventListener("mousedown", handleClickOutside);
            };
        }, []);

        const handleFeatureClick = (page) => {
            setCurrentPage(page);
            setIsFeaturesDropdownOpen(false);
        };

        return (
            <header className="bg-gradient-to-r from-blue-700 to-blue-900 text-white p-4 shadow-lg rounded-b-2xl">
                <div className="container mx-auto flex flex-col md:flex-row justify-between items-center">
                    <h1 className="text-3xl font-extrabold mb-2 md:mb-0 font-playfair">Uni2Work</h1>
                    <nav className="space-x-2 md:space-x-4 flex flex-wrap justify-center">
                        <button onClick={() => setCurrentPage('home')} className="nav-button flex items-center">
                            <Home className="w-5 h-5 mr-1" /> Home
                        </button>

                        <div className="relative" ref={dropdownRef}>
                            <button
                                onClick={() => setIsFeaturesDropdownOpen(!isFeaturesDropdownOpen)}
                                className="nav-button flex items-center"
                                aria-haspopup="true"
                                aria-expanded={isFeaturesDropdownOpen}
                            >
                                <ChevronDown className={`w-4 h-4 mr-1 transition-transform duration-200 ${isFeaturesDropdownOpen ? 'rotate-180' : ''}`} /> Features
                            </button>
                            {isFeaturesDropdownOpen && (
                                <div className="absolute top-full left-0 mt-2 w-48 bg-white text-gray-800 rounded-lg shadow-xl py-2 z-50 transition-opacity duration-200 ease-out animate-fade-in-down border border-blue-200">
                                    <button onClick={() => handleFeatureClick('jobPortal')} className="dropdown-item flex items-center"><Briefcase className="w-4 h-4 mr-2" /> Job Portal</button>
                                    <button onClick={() => handleFeatureClick('shortCourses')} className="dropdown-item flex items-center"><BookOpen className="w-4 h-4 mr-2" /> Short Courses</button>
                                    <button onClick={() => handleFeatureClick('workshopsVideos')} className="dropdown-item flex items-center"><Video className="w-4 h-4 mr-2" /> Workshops & Videos</button>
                                    <button onClick={() => handleFeatureClick('curriculumMeetings')} className="dropdown-item flex items-center"><Calendar className="w-4 h-4 mr-2" /> Curriculum Meetings</button>
                                    <button onClick={() => handleFeatureClick('projectMentorship')} className="dropdown-item flex items-center"><Award className="w-4 h-4 mr-2" /> Project Mentorship</button>
                                    <button onClick={() => handleFeatureClick('suggestions')} className="dropdown-item flex items-center"><Lightbulb className="w-4 h-4 mr-2" /> Suggestions</button>
                                    <button onClick={() => handleFeatureClick('chat')} className="dropdown-item flex items-center"><MessageSquare className="w-4 h-4 mr-2" /> Chat</button>
                                </div>
                            )}
                        </div>

                        <button onClick={() => setCurrentPage('about')} className="nav-button flex items-center"><Info className="w-5 h-5 mr-1" /> About Us</button>
                        <button onClick={() => setCurrentPage('contact')} className="nav-button flex items-center"><Mail className="w-5 h-5 mr-1" /> Contact</button>
                        {userId && userRole && userRole !== 'guest' && <button onClick={() => setCurrentPage('dashboard')} className="nav-button flex items-center"><User className="w-5 h-5 mr-1" /> Dashboard</button>}
                        <button onClick={handleLogout} className="nav-button flex items-center">
                            <LogOut className="w-5 h-5 mr-1" /> {userId ? 'Sign Out' : 'Sign In / Register'}
                        </button>
                    </nav>
                </div>
            </header>
        );
    };

    const Footer = () => (
        <footer className="bg-gray-800 text-white p-6 mt-8 rounded-t-2xl shadow-inner font-roboto">
            <div className="container mx-auto text-center text-sm">
                <p>&copy; {new Date().getFullYear()} Uni2Work. All rights reserved. | Connecting Futures: Empowering Graduates.</p>
                <p className="mt-2">Developed with ❤️ by Team Sparks for Rajarata University of Sri Lanka.</p>
            </div>
        </footer>
    );

    const HomePage = () => (
        <div className="p-8 bg-white rounded-2xl shadow-xl animate-fade-in font-roboto">
            <h2 className="text-4xl font-bold text-center text-blue-800 mb-6 font-playfair">Welcome to Uni2Work!</h2>
            <p className="text-lg text-gray-700 leading-relaxed mb-6 text-center max-w-3xl mx-auto">
                A collaborative web platform designed to bridge the gap between academic instruction and the demands of the real world of business.
                We empower graduates by fusing academia and business into a common digital environment.
            </p>
            <div className="grid md:grid-cols-2 gap-8 mt-10">
                <div className="bg-blue-50 p-6 rounded-2xl shadow-md hover:shadow-xl transition-shadow duration-300 transform hover:-translate-y-1">
                    <h3 className="text-2xl font-semibold text-blue-700 mb-3 flex items-center font-playfair">
                        <Book className="w-6 h-6 mr-2 text-blue-500" />
                        Our Mission
                    </h3>
                    <p className="text-gray-600">
                        To develop a cooperative online platform that consistently links academic institutions and business sectors,
                        guaranteeing that curricula stay in line with practical needs. We aim to prepare graduates who are self-assured,
                        competent, and prepared to make a significant contribution to society.
                    </p>
                </div>
                <div className="bg-blue-50 p-6 rounded-2xl shadow-md hover:shadow-xl transition-shadow duration-300 transform hover:-translate-y-1">
                    <h3 className="text-2xl font-semibold text-blue-700 mb-3 flex items-center font-playfair">
                        <GraduationCap className="w-6 h-6 mr-2 text-blue-500" />
                        Our Vision
                    </h3>
                    <p className="text-gray-600">
                        To establish a smooth collaboration between academia and business that enables each graduate to develop
                        into a competent, self-assured, and employable professional prepared to spearhead innovation and expansion.
                    </p>
                </div>
            </div>
            <div className="mt-10 text-center">
                <button
                    onClick={() => setCurrentPage('features')}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 font-montserrat"
                >
                    Explore Our Features
                </button>
            </div>
        </div>
    );

    const FeaturesPage = ({ setCurrentPage }) => (
        <div className="p-8 bg-white rounded-2xl shadow-xl animate-fade-in font-roboto">
            <h2 className="text-4xl font-bold text-center text-blue-800 mb-8 font-playfair">Core Features of Uni2Work</h2>
            <p className="text-lg text-gray-700 leading-relaxed mb-10 text-center max-w-3xl mx-auto">
                Discover the powerful tools and opportunities Uni2Work offers to connect students, academics, and industry professionals.
            </p>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
                {[
                    {
                        title: "Curriculum Alignment Meetings",
                        description: "Collaborate with industry experts to shape academic materials, ensuring they meet current market needs.",
                        icon: <Calendar className="w-10 h-10 text-blue-600" />,
                        page: 'curriculumMeetings'
                    },
                    {
                        title: "Co-creation Workshops & Videos",
                        description: "Engage in interactive workshops and access industry-led video content to stay updated on new trends and technologies.",
                        icon: <Video className="w-10 h-10 text-green-600" />,
                        page: 'workshopsVideos'
                    },
                    {
                        title: "Jobs and Internship Portal",
                        description: "Find verified internships and job opportunities directly from our partner companies to kickstart your career.",
                        icon: <Briefcase className="w-10 h-10 text-purple-600" />,
                        page: 'jobPortal'
                    },
                    {
                        title: "Short Courses Offered by Companies",
                        description: "Enroll in accredited, skill-based courses provided by industry leaders to enhance your competencies beyond traditional academics.",
                        icon: <BookOpen className="w-10 h-10 text-red-600" />,
                        page: 'shortCourses'
                    },
                    {
                        title: "Mentoring for Final Year Projects",
                        description: "Receive professional evaluation and guidance from industry mentors for your final year projects, ensuring practical relevance and high quality.",
                        icon: <Award className="w-10 h-10 text-yellow-600" />,
                        page: 'projectMentorship'
                    },
                    {
                        title: "Suggestion Area",
                        description: "Share your ideas and feedback to help us improve the Uni2Work platform.",
                        icon: <Lightbulb className="w-10 h-10 text-orange-600" />,
                        page: 'suggestions'
                    },
                    {
                        title: "Chat Area",
                        description: "Connect and communicate with other users, either with your identity or anonymously.",
                        icon: <MessageSquare className="w-10 h-10 text-teal-600" />,
                        page: 'chat'
                    }
                ].map((feature, index) => (
                    <div key={index} className="bg-white p-8 rounded-2xl shadow-lg hover:shadow-xl transition-shadow duration-300 border border-blue-100 flex flex-col items-center text-center transform hover:-translate-y-1">
                        <div className="mb-5 p-4 bg-blue-50 rounded-full shadow-inner">{feature.icon}</div>
                        <h3 className="text-2xl font-bold text-blue-800 mb-3 font-playfair">{feature.title}</h3>
                        <p className="text-gray-700 text-md leading-relaxed mb-6 flex-grow">{feature.description}</p>
                        <button
                            onClick={() => setCurrentPage(feature.page)}
                            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-6 rounded-full shadow-md hover:shadow-lg transition-all duration-300 transform hover:scale-105 font-montserrat"
                        >
                            Explore {feature.title.split(' ')[0]}
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );

    const JobPortalPage = ({ setCurrentPage }) => {
        const [searchTerm, setSearchTerm] = useState('');
        const [filterLocation, setFilterLocation] = useState('');

        const filteredJobs = jobListings.filter(job => {
            const matchesSearchTerm = job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                      job.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                      job.company.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesLocation = filterLocation === '' || job.location.toLowerCase().includes(filterLocation.toLowerCase());
            return matchesSearchTerm && matchesLocation;
        });

        return (
            <div className="p-8 bg-white rounded-2xl shadow-xl animate-fade-in font-roboto">
                <h2 className="text-4xl font-bold text-center text-blue-800 mb-6 font-playfair">Job and Internship Portal</h2>
                <p className="text-lg text-gray-700 leading-relaxed mb-6 text-center">
                    Explore verified job opportunities and internships from trusted industry partners. Apply and launch your career today!
                </p>
                {userRole === 'company' && (
                    <div className="text-center mb-6">
                        <button
                            onClick={() => { setShowAddJobModal(true); setEditingJob(null); setNewJob({ title: '', company: '', location: '', description: '' }); }}
                            className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-5 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 flex items-center justify-center mx-auto font-montserrat"
                        >
                            <Briefcase className="w-5 h-5 mr-2" />
                            Post a New Job
                        </button>
                    </div>
                )}

                <div className="mb-6 flex flex-col md:flex-row gap-4">
                    <div className="relative flex-grow">
                        <input
                            type="text"
                            placeholder="Search jobs by title, company, or description..."
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 pl-10 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                        {searchTerm && (
                            <XCircle
                                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5 cursor-pointer hover:text-gray-600"
                                onClick={() => setSearchTerm('')}
                            />
                        )}
                    </div>
                    <div className="relative">
                        <input
                            type="text"
                            placeholder="Filter by location..."
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 pl-10 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={filterLocation}
                            onChange={(e) => setFilterLocation(e.target.value)}
                        />
                        <MapPin className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                        {filterLocation && (
                            <XCircle
                                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5 cursor-pointer hover:text-gray-600"
                                onClick={() => setFilterLocation('')}
                            />
                        )}
                    </div>
                </div>

                {loading && (
                    <div className="text-center text-blue-600 text-xl font-semibold py-4">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
                        Loading Job Listings...
                    </div>
                )}
                {!loading && filteredJobs.length === 0 && (
                    <p className="text-center text-gray-600 py-4">No job listings available matching your criteria.</p>
                )}
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
                    {filteredJobs.map(job => (
                        <div key={job.id} className="bg-blue-50 p-6 rounded-2xl shadow-md hover:shadow-xl transition-shadow duration-300 border border-blue-200">
                            <h3 className="text-xl font-bold text-blue-800 mb-2 font-playfair">{job.title}</h3>
                            <p className="text-gray-700 text-lg mb-1"><span className="font-semibold">Company:</span> {job.company}</p>
                            <p className="text-gray-600 text-md mb-3"><span className="font-semibold">Location:</span> {job.location}</p>
                            <p className="text-gray-800 leading-relaxed text-sm">{job.description}</p>
                            <p className="text-gray-500 text-xs mt-3">Posted by: {job.postedBy} on {new Date(job.timestamp).toLocaleDateString()}</p>
                            {userRole === 'student' && (
                                <button className="mt-4 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full font-montserrat">Apply Now</button>
                            )}
                            {userRole === 'company' && job.postedBy === userId && (
                                <div className="mt-4 flex space-x-2">
                                    <button
                                        onClick={() => handleEditJobClick(job)}
                                        className="bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-2 px-4 rounded-full font-montserrat"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        onClick={() => handleDeleteJob(job.id)}
                                        className="bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-4 rounded-full font-montserrat"
                                    >
                                        Delete
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
                <div className="text-center mt-8">
                    <button
                        onClick={() => setCurrentPage('features')}
                        className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold py-2 px-4 rounded-full flex items-center justify-center mx-auto transition-colors duration-200"
                    >
                        <XCircle className="w-4 h-4 mr-2" />
                        Back to Features
                    </button>
                </div>
            </div>
        );
    };

    const ShortCoursesPage = ({ setCurrentPage }) => {
        const [searchTerm, setSearchTerm] = useState('');
        const [filterMode, setFilterMode] = useState('');

        const filteredCourses = shortCourses.filter(course => {
            const matchesSearchTerm = course.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                      course.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                      course.company.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesMode = filterMode === '' || course.mode === filterMode;
            return matchesSearchTerm && matchesMode;
        });

        return (
            <div className="p-8 bg-white rounded-2xl shadow-xl animate-fade-in font-roboto">
                <h2 className="text-4xl font-bold text-center text-blue-800 mb-6 font-playfair">Company-Offered Short Courses</h2>
                <p className="text-lg text-gray-700 leading-relaxed mb-6 text-center">
                    Gain practical, industry-relevant skills through certified short courses offered by leading companies.
                </p>
                {userRole === 'company' && (
                    <div className="text-center mb-6">
                        <button
                            onClick={() => { setShowAddCourseModal(true); setEditingCourse(null); setNewCourse({ title: '', company: '', duration: '', mode: 'Online', certificate: true, description: '' }); }}
                            className="bg-purple-600 hover:bg-purple-700 text-white font-bold py-2 px-5 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 flex items-center justify-center mx-auto font-montserrat"
                        >
                            <BookOpen className="w-5 h-5 mr-2" />
                            Create New Course
                        </button>
                    </div>
                )}

                <div className="mb-6 flex flex-col md:flex-row gap-4">
                    <div className="relative flex-grow">
                        <input
                            type="text"
                            placeholder="Search courses by title, company, or description..."
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 pl-10 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                        {searchTerm && (
                            <XCircle
                                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5 cursor-pointer hover:text-gray-600"
                                onClick={() => setSearchTerm('')}
                            />
                        )}
                    </div>
                    <div className="relative">
                        <select
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 pl-10 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={filterMode}
                            onChange={(e) => setFilterMode(e.target.value)}
                        >
                            <option value="">All Modes</option>
                            <option value="Online">Online</option>
                            <option value="In-person">In-person</option>
                            <option value="Hybrid">Hybrid</option>
                        </select>
                        <Info className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                    </div>
                </div>

                {loading && (
                    <div className="text-center text-blue-600 text-xl font-semibold py-4">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
                        Loading Short Courses...
                    </div>
                )}
                {!loading && filteredCourses.length === 0 && (
                    <p className="text-center text-gray-600 py-4">No short courses available matching your criteria.</p>
                )}
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
                    {filteredCourses.map(course => (
                        <div key={course.id} className="bg-blue-50 p-6 rounded-2xl shadow-md hover:shadow-xl transition-shadow duration-300 border border-blue-200">
                            <h3 className="text-xl font-bold text-blue-800 mb-2 font-playfair">{course.title}</h3>
                            <div className="text-gray-700 text-sm mb-3">
                                Offered by: <strong className="text-blue-700">{course.company}</strong> | Duration: {course.duration} | Mode: {course.mode} | Certificate: {course.certificate ? '✅' : '❌'}
                            </div>
                            <p className="text-gray-800 leading-relaxed text-sm">{course.description}</p>
                            {userRole === 'student' && (
                                <button className="mt-4 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full font-montserrat">Enroll Now</button>
                            )}
                            {userRole === 'company' && course.postedBy === userId && (
                                <div className="mt-4 flex space-x-2">
                                    <button
                                        onClick={() => handleEditCourseClick(course)}
                                        className="bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-2 px-4 rounded-full font-montserrat"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        onClick={() => handleDeleteCourse(course.id)}
                                        className="bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-4 rounded-full font-montserrat"
                                    >
                                        Delete
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
                <div className="text-center mt-8">
                    <button
                        onClick={() => setCurrentPage('features')}
                        className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold py-2 px-4 rounded-full flex items-center justify-center mx-auto transition-colors duration-200"
                    >
                        <XCircle className="w-4 h-4 mr-2" />
                        Back to Features
                    </button>
                </div>
            </div>
        );
    };

    const WorkshopsVideosPage = ({ setCurrentPage }) => {
        const [searchTerm, setSearchTerm] = useState('');
        const [filterType, setFilterType] = useState(''); // 'workshop' or 'video'

        const filteredWorkshops = workshops.filter(item => {
            const matchesSearchTerm = item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                      item.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                      (item.speaker && item.speaker.toLowerCase().includes(searchTerm.toLowerCase()));
            const matchesType = filterType === '' || (filterType === 'workshop' && !item.videoUrl) || (filterType === 'video' && item.videoUrl);
            return matchesSearchTerm && matchesType;
        });

        const upcomingWorkshops = filteredWorkshops.filter(w => !w.videoUrl);
        const awarenessVideos = filteredWorkshops.filter(w => w.videoUrl);

        return (
            <div className="p-8 bg-white rounded-2xl shadow-xl animate-fade-in font-roboto">
                <h2 className="text-4xl font-bold text-center text-blue-800 mb-6 font-playfair">Co-Creation Workshops & Awareness Videos</h2>
                <p className="text-lg text-gray-700 leading-relaxed mb-6 text-center">
                    Learn from the industry through live workshops and recorded insights from professionals.
                </p>
                {userRole === 'company' && (
                    <div className="text-center mb-6">
                        <button
                            onClick={() => { setShowAddWorkshopModal(true); setEditingWorkshop(null); setNewWorkshop({ title: '', date: '', time: '', speaker: '', description: '', videoUrl: '' }); }}
                            className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-5 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 flex items-center justify-center mx-auto font-montserrat"
                        >
                            <Video className="w-5 h-5 mr-2" />
                            Schedule New Workshop
                        </button>
                    </div>
                )}

                <div className="mb-6 flex flex-col md:flex-row gap-4">
                    <div className="relative flex-grow">
                        <input
                            type="text"
                            placeholder="Search workshops or videos..."
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 pl-10 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                        {searchTerm && (
                            <XCircle
                                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5 cursor-pointer hover:text-gray-600"
                                onClick={() => setSearchTerm('')}
                            />
                        )}
                    </div>
                    <div className="relative">
                        <select
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 pl-10 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={filterType}
                            onChange={(e) => setFilterType(e.target.value)}
                        >
                            <option value="">All Types</option>
                            <option value="workshop">Workshops</option>
                            <option value="video">Videos</option>
                        </select>
                        <Info className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                    </div>
                </div>

                {loading && (
                    <div className="text-center text-blue-600 text-xl font-semibold py-4">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
                        Loading Content...
                    </div>
                )}
                {!loading && filteredWorkshops.length === 0 && (
                    <p className="text-center text-gray-600 py-4">No workshops or videos available matching your criteria.</p>
                )}

                {upcomingWorkshops.length > 0 && (
                    <>
                        <h3 className="text-3xl font-bold text-blue-700 mb-4 font-playfair">Upcoming Workshops</h3>
                        <div className="grid md:grid-cols-2 gap-6 mb-8">
                            {upcomingWorkshops.map(workshop => (
                                <div key={workshop.id} className="bg-blue-50 p-6 rounded-2xl shadow-md hover:shadow-xl transition-shadow duration-300 border border-blue-200">
                                    <h4 className="text-xl font-bold text-blue-800 mb-2 font-playfair">{workshop.title}</h4>
                                    <p className="text-gray-700 text-sm mb-2">
                                        <strong className="font-semibold">Date:</strong> {workshop.date}<br/>
                                        <strong className="font-semibold">Time:</strong> {workshop.time}<br/>
                                        <strong className="font-semibold">Speaker:</strong> {workshop.speaker}
                                    </p>
                                    <p className="text-gray-800 leading-relaxed text-sm mb-4">
                                        {workshop.description}
                                    </p>
                                    {userRole === 'student' && (
                                        <button className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full font-montserrat">Register Now</button>
                                    )}
                                    {userRole === 'company' && workshop.scheduledBy === userId && (
                                        <div className="mt-4 flex space-x-2">
                                            <button
                                                onClick={() => handleEditWorkshopClick(workshop)}
                                                className="bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-2 px-4 rounded-full font-montserrat"
                                            >
                                                Edit
                                            </button>
                                            <button
                                                onClick={() => handleDeleteWorkshop(workshop.id)}
                                                className="bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-4 rounded-full font-montserrat"
                                            >
                                                Delete
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </>
                )}

                {awarenessVideos.length > 0 && (
                    <>
                        <h3 className="text-3xl font-bold text-blue-700 mb-4 font-playfair">Awareness Video Library</h3>
                        <div className="grid md:grid-cols-2 gap-6">
                            {awarenessVideos.map(video => (
                                <div key={video.id} className="bg-blue-50 p-6 rounded-2xl shadow-md hover:shadow-xl transition-shadow duration-300 border border-blue-200">
                                    <h4 className="text-xl font-bold text-blue-800 mb-2 font-playfair">{video.title}</h4>
                                    <div className="aspect-video w-full mb-4 rounded-lg overflow-hidden">
                                        <iframe
                                            src={video.videoUrl}
                                            frameBorder="0"
                                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                            allowFullScreen
                                            className="w-full h-full"
                                            title={video.title}
                                        ></iframe>
                                    </div>
                                    <p className="text-gray-800 leading-relaxed text-sm">
                                        {video.description}
                                    </p>
                                    {userRole === 'company' && video.scheduledBy === userId && (
                                        <div className="mt-4 flex space-x-2">
                                            <button
                                                onClick={() => handleEditWorkshopClick(video)}
                                                className="bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-2 px-4 rounded-full font-montserrat"
                                            >
                                                Edit
                                            </button>
                                            <button
                                                onClick={() => handleDeleteWorkshop(video.id)}
                                                className="bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-4 rounded-full font-montserrat"
                                            >
                                                Delete
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </>
                )}

                <div className="text-center mt-8">
                    <button
                        onClick={() => setCurrentPage('features')}
                        className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold py-2 px-4 rounded-full flex items-center justify-center mx-auto transition-colors duration-200"
                    >
                        <XCircle className="w-4 h-4 mr-2" />
                        Back to Features
                    </button>
                </div>
            </div>
        );
    };

    const CurriculumMeetingsPage = React.memo(({ setCurrentPage, curriculumMeetings, handleCurriculumSubmit, curriculumMeeting, setCurriculumMeeting, userRole, loading, handleEditMeetingClick, handleDeleteMeeting }) => {
        const [searchTerm, setSearchTerm] = useState('');
        const [filterType, setFilterType] = useState('');

        const filteredMeetings = curriculumMeetings.filter(meeting => {
            const matchesSearchTerm = meeting.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                      meeting.agenda.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                      meeting.location.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                      (meeting.participants && meeting.participants.toLowerCase().includes(searchTerm.toLowerCase()));
            const matchesType = filterType === '' || meeting.type === filterType;
            return matchesSearchTerm && matchesType;
        });

        return (
            <div className="p-8 bg-white rounded-2xl shadow-xl animate-fade-in font-roboto">
                <h2 className="text-4xl font-bold text-center text-blue-800 mb-6 font-playfair">Curriculum Alignment Meetings</h2>
                <p className="text-lg text-gray-700 leading-relaxed mb-6 text-center">
                    Collaborate with industry and academia to shape future curricula.
                </p>
                {(userRole === 'academic' || userRole === 'company') && (
                    <div className="text-center mb-6">
                        <button
                            onClick={() => { setShowAddMeetingModal(true); setEditingMeeting(null); setCurriculumMeeting({ title: '', datetime: '', type: 'Online', location: '', participants: '', agenda: '' }); }}
                            className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-5 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 flex items-center justify-center mx-auto font-montserrat"
                        >
                            <Calendar className="w-5 h-5 mr-2" />
                            Schedule New Meeting
                        </button>
                    </div>
                )}

                <div className="mb-6 flex flex-col md:flex-row gap-4">
                    <div className="relative flex-grow">
                        <input
                            type="text"
                            placeholder="Search meetings by title, agenda, location..."
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 pl-10 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                        {searchTerm && (
                            <XCircle
                                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5 cursor-pointer hover:text-gray-600"
                                onClick={() => setSearchTerm('')}
                            />
                        )}
                    </div>
                    <div className="relative">
                        <select
                            className="shadow appearance-none border rounded-lg w-full py-2 px-3 pl-10 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                            value={filterType}
                            onChange={(e) => setFilterType(e.target.value)}
                        >
                            <option value="">All Types</option>
                            <option value="Online">Online</option>
                            <option value="In-person">In-person</option>
                        </select>
                        <Info className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                    </div>
                </div>

                {loading && (
                    <div className="text-center text-blue-600 text-xl font-semibold py-4">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
                        Loading Meetings...
                    </div>
                )}
                {!loading && filteredMeetings.length === 0 && (
                    <p className="text-center text-gray-600 py-4">No curriculum alignment meetings scheduled yet matching your criteria.</p>
                )}
                <div className="grid md:grid-cols-2 gap-6">
                    {filteredMeetings.map(meeting => (
                        <div key={meeting.id} className="bg-gray-50 p-6 rounded-2xl shadow-md border border-gray-200">
                            <h4 className="text-xl font-bold text-blue-800 mb-2 font-playfair">{meeting.title}</h4>
                            <p className="text-gray-700 text-sm mb-1">
                                <strong className="font-semibold">Date & Time:</strong> {new Date(meeting.datetime).toLocaleString()}
                            </p>
                            <p className="text-gray-700 text-sm mb-1">
                                <strong className="font-semibold">Type:</strong> {meeting.type}
                            </p>
                            <p className="text-gray-700 text-sm mb-1">
                                <strong className="font-semibold">Location:</strong> {meeting.location}
                            </p>
                            {meeting.participants && (
                                <p className="text-gray-700 text-sm mb-1">
                                    <strong className="font-semibold">Participants:</strong> {meeting.participants}
                                </p>
                            )}
                            {meeting.agenda && (
                                <p className="text-gray-700 text-sm mb-1">
                                    <strong className="font-semibold">Agenda:</strong> {meeting.agenda}
                                </p>
                            )}
                            <p className="text-gray-500 text-xs mt-3">Scheduled by: {meeting.scheduledBy} on {new Date(meeting.timestamp).toLocaleDateString()}</p>
                            {(userRole === 'academic' || userRole === 'company') && meeting.scheduledBy === userId && (
                                <div className="mt-4 flex space-x-2">
                                    <button
                                        onClick={() => handleEditMeetingClick(meeting)}
                                        className="bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-2 px-4 rounded-full font-montserrat"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        onClick={() => handleDeleteMeeting(meeting.id)}
                                        className="bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-4 rounded-full font-montserrat"
                                    >
                                        Delete
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
                <div className="text-center mt-8">
                    <button
                        onClick={() => setCurrentPage('features')}
                        className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold py-2 px-4 rounded-full flex items-center justify-center mx-auto transition-colors duration-200"
                    >
                        <XCircle className="w-4 h-4 mr-2" />
                        Back to Features
                    </button>
                </div>
            </div>
        );
    });

    const ProjectMentorshipPage = React.memo(({ setCurrentPage, projectSubmissions, handleProjectSubmit, projectSubmission, setProjectSubmission, userRole, loading }) => {
        const [searchTerm, setSearchTerm] = useState('');
        const [filterStatus, setFilterStatus] = useState('');

        const filteredSubmissions = projectSubmissions.filter(project => {
            const matchesSearchTerm = project.projectTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                      project.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                      project.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                      (project.mentor && project.mentor.toLowerCase().includes(searchTerm.toLowerCase()));
            const matchesStatus = filterStatus === '' || project.status === filterStatus;
            return matchesSearchTerm && matchesStatus;
        });

        return (
            <div className="p-8 bg-white rounded-2xl shadow-xl animate-fade-in font-roboto">
                <h2 className="text-4xl font-bold text-center text-blue-800 mb-6 font-playfair">Final Year Project Submission</h2>
                <p className="text-lg text-gray-700 leading-relaxed mb-6 text-center">
                    Submit your final year project to get feedback and guidance from industry mentors.
                </p>
                {userRole === 'student' && (
                    <div className="max-w-md mx-auto bg-blue-50 p-6 rounded-2xl shadow-md">
                        <form onSubmit={handleProjectSubmit} className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
                            <div>
                                <label htmlFor="studentName" className="block text-gray-700 text-sm font-bold mb-2">Student Name:</label>
                                <input
                                    type="text"
                                    id="studentName"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={projectSubmission.studentName}
                                    onChange={(e) => setProjectSubmission({ ...projectSubmission, studentName: e.target.value })}
                                    required
                                />
                            </div>
                            <div>
                                <label htmlFor="studentEmail" className="block text-gray-700 text-sm font-bold mb-2">Email:</label>
                                <input
                                    type="email"
                                    id="studentEmail"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={projectSubmission.email}
                                    onChange={(e) => setProjectSubmission({ ...projectSubmission, email: e.target.value })}
                                    required
                                />
                            </div>
                            <div>
                                <label htmlFor="projectTitle" className="block text-gray-700 text-sm font-bold mb-2">Project Title:</label>
                                <input
                                    type="text"
                                    id="projectTitle"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={projectSubmission.projectTitle}
                                    onChange={(e) => setProjectSubmission({ ...projectSubmission, projectTitle: e.target.value })}
                                    required
                                />
                            </div>
                            <div>
                                <label htmlFor="projectDescription" className="block text-gray-700 text-sm font-bold mb-2">Project Description:</label>
                                <textarea
                                    id="projectDescription"
                                    rows="6"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={projectSubmission.description}
                                    onChange={(e) => setProjectSubmission({ ...projectSubmission, description: e.target.value })}
                                    required
                                ></textarea>
                            </div>
                            <div>
                                <label htmlFor="projectFile" className="block text-gray-700 text-sm font-bold mb-2">Upload Project File (PDF/ZIP):</label>
                                <input
                                    type="file"
                                    id="projectFile"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    accept=".pdf,.zip"
                                    onChange={(e) => setProjectSubmission({ ...projectSubmission, projectFile: e.target.files[0] })}
                                    required
                                />
                                {projectSubmission.projectFile && <p className="text-xs text-gray-500 mt-1">Selected: {projectSubmission.projectFile.name}</p>}
                            </div>
                            <div>
                                <label htmlFor="mentorSelect" className="block text-gray-700 text-sm font-bold mb-2">Select Mentor (optional):</label>
                                <select
                                    id="mentorSelect"
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={projectSubmission.mentor}
                                    onChange={(e) => setProjectSubmission({ ...projectSubmission, mentor: e.target.value })}
                                >
                                    <option value="">Assign Automatically</option>
                                    <option value="mentor1">Mr. R. Perera (Software Industry)</option>
                                    <option value="mentor2">Ms. K. Silva (Telecom Expert)</option>
                                </select>
                            </div>
                            <button
                                type="submit"
                                className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline transition-colors duration-200 w-full font-montserrat"
                                disabled={loading}
                            >
                                {loading ? 'Submitting...' : 'Submit Project'}
                            </button>
                        </form>
                    </div>
                )}
                {(userRole === 'academic' || userRole === 'company') && (
                    <div className="mt-8 bg-gray-50 p-6 rounded-2xl shadow-md border border-gray-200">
                        <h3 className="text-3xl font-bold text-blue-700 mb-4 font-playfair">Projects for Review</h3>
                        <div className="mb-6 flex flex-col md:flex-row gap-4">
                            <div className="relative flex-grow">
                                <input
                                    type="text"
                                    placeholder="Search projects by title, student, or description..."
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 pl-10 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                                {searchTerm && (
                                    <XCircle
                                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5 cursor-pointer hover:text-gray-600"
                                        onClick={() => setSearchTerm('')}
                                    />
                                )}
                            </div>
                            <div className="relative">
                                <select
                                    className="shadow appearance-none border rounded-lg w-full py-2 px-3 pl-10 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                    value={filterStatus}
                                    onChange={(e) => setFilterStatus(e.target.value)}
                                >
                                    <option value="">All Statuses</option>
                                    <option value="Pending Review">Pending Review</option>
                                    <option value="In Review">In Review</option>
                                    <option value="Approved">Approved</option>
                                    <option value="Rejected">Rejected</option>
                                </select>
                                <Info className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                            </div>
                        </div>
                        <div className="grid md:grid-cols-2 gap-6">
                            {filteredSubmissions.length === 0 ? (
                                <p className="text-gray-600 text-center col-span-full">No projects awaiting review matching your criteria.</p>
                            ) : (
                                filteredSubmissions.map(project => (
                                    <div key={project.id} className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                                        <h4 className="text-lg font-bold text-blue-700 mb-1">{project.projectTitle}</h4>
                                        <p className="text-gray-700 text-sm"><strong>Student:</strong> {project.studentName}</p>
                                        <p className="text-gray-600 text-xs"><strong>Email:</strong> {project.email}</p>
                                        <p className="text-gray-600 text-xs"><strong>File:</strong> <a href={project.fileUrl} target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:underline">{project.fileName}</a></p>
                                        <p className="text-gray-600 text-xs"><strong>Status:</strong> <span className="font-semibold text-purple-600">{project.status}</span></p>
                                        <p className="text-gray-500 text-xs mt-2">Submitted on: {new Date(project.timestamp).toLocaleDateString()}</p>
                                        <button className="mt-3 bg-purple-600 hover:bg-purple-700 text-white text-sm py-1.5 px-3 rounded-full font-montserrat">Review Project</button>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}
                <div className="text-center mt-8">
                    <button
                        onClick={() => setCurrentPage('features')}
                        className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold py-2 px-4 rounded-full flex items-center justify-center mx-auto transition-colors duration-200"
                    >
                        <XCircle className="w-4 h-4 mr-2" />
                        Back to Features
                    </button>
                </div>
            </div>
        );
    });

    const SuggestionsPage = React.memo(({ handleSubmitSuggestion, suggestions, loading, userRole }) => {
        const [newSuggestion, setNewSuggestion] = useState('');

        return (
            <div className="p-8 bg-white rounded-2xl shadow-xl animate-fade-in font-roboto">
                <h2 className="text-4xl font-bold text-center text-blue-800 mb-6 font-playfair">Suggestions Box</h2>
                <p className="text-lg text-gray-700 leading-relaxed mb-6 text-center">
                    Your feedback helps us improve! Share your ideas, features requests, or any suggestions you have for Uni2Work.
                </p>

                <div className="max-w-md mx-auto bg-blue-50 p-6 rounded-2xl shadow-md mb-8">
                    <h3 className="text-2xl font-bold text-blue-800 mb-4 text-center font-playfair">Submit a Suggestion</h3>
                    <form onSubmit={(e) => { e.preventDefault(); handleSubmitSuggestion(newSuggestion); setNewSuggestion(''); }} className="space-y-4">
                        <div>
                            <label htmlFor="suggestionText" className="block text-gray-700 text-sm font-bold mb-2">Your Suggestion:</label>
                            <textarea
                                id="suggestionText"
                                rows="5"
                                className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                placeholder="e.g., Add a dark mode option, improve search filters..."
                                value={newSuggestion}
                                onChange={(e) => setNewSuggestion(e.target.value)}
                                required
                            ></textarea>
                        </div>
                        <button
                            type="submit"
                            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline transition-colors duration-200 w-full font-montserrat"
                            disabled={loading}
                        >
                            {loading ? 'Submitting...' : 'Submit Suggestion'}
                        </button>
                    </form>
                </div>

                <div className="mt-8 bg-gray-50 p-6 rounded-2xl shadow-md border border-gray-200">
                    <h3 className="text-3xl font-bold text-blue-700 mb-4 font-playfair">Recent Suggestions</h3>
                    {loading && (
                        <div className="text-center text-blue-600 text-xl font-semibold py-4">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
                            Loading Suggestions...
                        </div>
                    )}
                    {!loading && suggestions.length === 0 && (
                        <p className="text-center text-gray-600 py-4">No suggestions submitted yet.</p>
                    )}
                    <div className="space-y-4 max-h-[40vh] overflow-y-auto pr-2">
                        {suggestions.map(sug => (
                            <div key={sug.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                                <p className="text-gray-800 font-semibold">{sug.suggestion}</p>
                                <p className="text-gray-600 text-sm mt-1">
                                    By: <span className="font-medium">{sug.userName}</span> ({sug.userRole}) on {new Date(sug.timestamp).toLocaleString()}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="text-center mt-8">
                    <button
                        onClick={() => setCurrentPage('features')}
                        className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold py-2 px-4 rounded-full flex items-center justify-center mx-auto transition-colors duration-200"
                    >
                        <XCircle className="w-4 h-4 mr-2" />
                        Back to Features
                    </button>
                </div>
            </div>
        );
    });

    const ChatPage = React.memo(({ chatMessages, chatMessageInput, setChatMessageInput, handleSendMessage, isAnonymousChat, setIsAnonymousChat, userId, userProfile, loading, chatContainerRef }) => {
        return (
            <div className="p-8 bg-white rounded-2xl shadow-xl animate-fade-in font-roboto flex flex-col h-[70vh]">
                <h2 className="text-4xl font-bold text-center text-blue-800 mb-6 font-playfair">Community Chat</h2>
                <p className="text-lg text-gray-700 leading-relaxed mb-6 text-center">
                    Connect with other users! You can chat with your identity or anonymously.
                </p>

                <div ref={chatContainerRef} className="flex-grow border border-gray-200 rounded-lg p-4 mb-4 overflow-y-auto bg-gray-50">
                    {loading && (
                        <div className="text-center text-blue-600 text-xl font-semibold py-4">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
                            Loading Messages...
                        </div>
                    )}
                    {!loading && chatMessages.length === 0 && (
                        <p className="text-center text-gray-600 py-4">No messages yet. Start the conversation!</p>
                    )}
                    {chatMessages.map(msg => (
                        <div key={msg.id} className={`mb-3 p-3 rounded-lg max-w-[80%] ${msg.senderId === userId ? 'bg-blue-200 ml-auto' : 'bg-gray-200 mr-auto'}`}>
                            <p className="font-semibold text-sm mb-1">
                                {msg.senderId === userId ? 'You' : msg.senderName} <span className="text-xs text-gray-500">({msg.senderRole})</span>
                            </p>
                            <p className="text-gray-800">{msg.message}</p>
                            <p className="text-xs text-gray-500 text-right mt-1">{new Date(msg.timestamp).toLocaleTimeString()}</p>
                        </div>
                    ))}
                </div>

                <form onSubmit={handleSendMessage} className="flex items-center space-x-3">
                    <label className="flex items-center cursor-pointer">
                        <input
                            type="checkbox"
                            className="form-checkbox h-5 w-5 text-blue-600 rounded"
                            checked={isAnonymousChat}
                            onChange={(e) => setIsAnonymousChat(e.target.checked)}
                        />
                        <span className="ml-2 text-gray-700 text-sm">Chat Anonymously</span>
                    </label>
                    <input
                        type="text"
                        className="flex-grow shadow appearance-none border rounded-full py-2 px-4 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                        placeholder="Type your message..."
                        value={chatMessageInput}
                        onChange={(e) => setChatMessageInput(e.target.value)}
                        disabled={loading}
                    />
                    <button
                        type="submit"
                        className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline transition-colors duration-200 font-montserrat"
                        disabled={loading || !chatMessageInput.trim()}
                    >
                        <Send className="w-5 h-5" />
                    </button>
                </form>

                <div className="text-center mt-8">
                    <button
                        onClick={() => setCurrentPage('features')}
                        className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold py-2 px-4 rounded-full flex items-center justify-center mx-auto transition-colors duration-200"
                    >
                        <XCircle className="w-4 h-4 mr-2" />
                        Back to Features
                    </button>
                </div>
            </div>
        );
    });

    const StudentDashboardPage = () => (
        <div className="p-8 bg-white rounded-2xl shadow-xl animate-fade-in font-roboto">
            <h2 className="text-4xl font-bold text-center text-blue-800 mb-6 font-playfair">Your Student Dashboard</h2>
            <p className="text-lg text-gray-700 leading-relaxed mb-6 text-center">
                Welcome, Student! Here's a summary of your activities and progress.
            </p>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* Profile Card */}
                <div className="bg-blue-50 p-6 rounded-2xl shadow-md border border-blue-200 text-center">
                    <h3 className="text-xl font-bold text-blue-800 mb-3 font-playfair">Your Profile</h3>
                    <img
                        src={userProfile?.profilePictureUrl || getPlaceholderImage(userProfile?.studentProfile?.name?.substring(0,1).toUpperCase() || 'S')}
                        alt="User Avatar"
                        className="rounded-full mx-auto mb-4 border-4 border-blue-300 object-cover w-24 h-24"
                    />
                    <p className="text-gray-800 font-semibold text-lg">Name: {userProfile?.studentProfile?.name || 'N/A'}</p>
                    <p className="text-gray-600 text-sm">Role: {userRole ? userRole.toUpperCase() : 'N/A'}</p>
                    <p className="text-gray-600 text-sm break-all">User ID: {userId || 'N/A'}</p>
                    <button onClick={() => setShowEditProfileModal(true)} className="mt-4 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full font-montserrat">Edit Profile</button>
                </div>
                {/* Skill Progress */}
                <div className="bg-green-50 p-6 rounded-2xl shadow-md border border-green-200">
                    <h3 className="text-xl font-bold text-green-800 mb-3 font-playfair">Skill Progress</h3>
                    <div className="mb-2">
                        <p className="text-gray-700 text-sm">Data Analytics</p>
                        <div className="w-full bg-gray-200 rounded-full h-2.5">
                            <div className="bg-green-600 h-2.5 rounded-full" style={{ width: '75%' }}></div>
                        </div>
                        <p className="text-right text-xs text-gray-500">75%</p>
                    </div>
                    <div className="mb-2">
                        <p className="text-gray-700 text-sm">Digital Marketing</p>
                        <div className="w-full bg-gray-200 rounded-full h-2.5">
                            <div className="bg-green-600 h-2.5 rounded-full" style={{ width: '60%' }}></div>
                        </div>
                        <p className="text-right text-xs text-gray-500">60%</p>
                    </div>
                    <button onClick={() => setCurrentPage('shortCourses')} className="mt-4 bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full font-montserrat">View Courses</button>
                </div>
                {/* Recent Applications (Mock Data) */}
                <div className="bg-yellow-50 p-6 rounded-2xl shadow-md border border-yellow-200">
                    <h3 className="text-xl font-bold text-yellow-800 mb-3 font-playfair">Recent Applications</h3>
                    <ul className="space-y-2">
                        <li>
                            <p className="font-semibold text-gray-800">Software Engineer Intern @ TechCorp</p>
                            <p className="text-sm text-gray-600">Status: <span className="text-blue-600">In Review</span></p>
                        </li>
                        <li>
                            <p className="font-semibold text-gray-800">Marketing Assistant @ Global Brands</p>
                            <p className="text-sm text-gray-600">Status: <span className="text-green-600">Interview Scheduled</span></p>
                        </li>
                    </ul>
                    <button onClick={() => showNotification("Application tracking feature is under development.", "info")} className="mt-4 bg-yellow-600 hover:bg-yellow-700 text-white font-bold py-2 px-4 rounded-full font-montserrat">Track All</button>
                </div>
                {/* Upcoming Meetings/Workshops (Based on fetched data) */}
                <div className="bg-purple-50 p-6 rounded-2xl shadow-md border border-purple-200">
                    <h3 className="text-xl font-bold text-purple-800 mb-3 font-playfair">Upcoming Events</h3>
                    <ul className="space-y-2">
                        {curriculumMeetings.slice(0, 2).map(meeting => (
                            <li key={meeting.id}>
                                <p className="font-semibold text-gray-800">Meeting: {meeting.title}</p>
                                <p className="text-sm text-gray-600">{new Date(meeting.datetime).toLocaleString()}</p>
                            </li>
                        ))}
                        {workshops.filter(w => !w.videoUrl).slice(0, 2).map(workshop => (
                            <li key={workshop.id}>
                                <p className="font-semibold text-gray-800">Workshop: {workshop.title}</p>
                                <p className="text-sm text-gray-600">{workshop.date}, {workshop.time}</p>
                            </li>
                        ))}
                        {curriculumMeetings.length === 0 && workshops.filter(w => !w.videoUrl).length === 0 && (
                            <p className="text-gray-600 text-sm">No upcoming events.</p>
                        )}
                    </ul>
                    <button onClick={() => setCurrentPage('curriculumMeetings')} className="mt-4 bg-purple-600 hover:bg-purple-700 text-white font-bold py-2 px-4 rounded-full font-montserrat">View Calendar</button>
                </div>
                {/* Project Submission Status */}
                <div className="bg-red-50 p-6 rounded-2xl shadow-md border border-red-200">
                    <h3 className="text-xl font-bold text-red-800 mb-3 font-playfair">Your Project Submissions</h3>
                    <ul className="space-y-2">
                        {projectSubmissions.filter(p => p.submittedBy === userId).length === 0 ? (
                            <p className="text-gray-600 text-sm">No projects submitted yet.</p>
                        ) : (
                            projectSubmissions.filter(p => p.submittedBy === userId).slice(0, 2).map(project => (
                                <li key={project.id}>
                                    <p className="font-semibold text-gray-800">{project.projectTitle}</p>
                                    <p className="text-sm text-gray-600">Status: <span className="font-semibold text-purple-600">{project.status}</span></p>
                                </li>
                            ))
                        )}
                    </ul>
                    <button onClick={() => setCurrentPage('projectMentorship')} className="mt-4 bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-full font-montserrat">Submit/View Projects</button>
                </div>
                {/* Certificate Showcase (Mock Data) */}
                <div className="bg-teal-50 p-6 rounded-2xl shadow-md border border-teal-200">
                    <h3 className="text-xl font-bold text-teal-800 mb-3 font-playfair">My Certificates</h3>
                    <div className="flex flex-wrap justify-center gap-2">
                        <span className="inline-block bg-teal-200 text-teal-800 text-xs px-3 py-1 rounded-full">Power BI Certified</span>
                        <span className="inline-block bg-teal-200 text-teal-800 text-xs px-3 py-1 rounded-full">Digital Marketing Pro</span>
                    </div>
                    <button className="mt-4 bg-teal-600 hover:bg-teal-700 text-white font-bold py-2 px-4 rounded-full font-montserrat">Download All</button>
                </div>
            </div>
            <div className="mt-8">
                <h3 className="text-2xl font-bold text-blue-800 mb-4 font-playfair">Browse Companies</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {companies.map(company => (
                        <div key={company.id} className="bg-gray-50 p-4 rounded-lg shadow-sm border border-gray-200 flex items-center space-x-4">
                            <img
                                src={company.profilePictureUrl || getPlaceholderImage(company.name.substring(0,1).toUpperCase(), 60, 60)}
                                alt={`${company.name} Logo`}
                                className="w-16 h-16 rounded-full object-cover border-2 border-gray-300"
                            />
                            <div>
                                <h4 className="text-lg font-semibold text-gray-800">{company.name}</h4>
                                <p className="text-sm text-gray-600">{company.type} - {company.location}</p>
                                <button
                                    onClick={() => setCurrentPage('companyProfile')}
                                    className="text-blue-600 hover:underline text-sm mt-1"
                                >
                                    View Profile
                                </button>
                            </div>
                        </div>
                    ))}
                    {companies.length === 0 && <p className="text-gray-600 col-span-full text-center">No companies registered yet.</p>}
                </div>
            </div>
        </div>
    );

    const AcademicDashboardPage = () => (
        <div className="p-8 bg-white rounded-2xl shadow-xl animate-fade-in font-roboto">
            <h2 className="text-4xl font-bold text-center text-blue-800 mb-6 font-playfair">Academic Dashboard</h2>
            <p className="text-lg text-gray-700 leading-relaxed mb-6 text-center">
                Welcome, Academic! Manage curriculum, review projects, and schedule events.
            </p>
            <div className="grid md:grid-cols-2 gap-6">
                {/* Profile Card */}
                <div className="bg-blue-50 p-6 rounded-2xl shadow-md border border-blue-200 text-center">
                    <h3 className="text-xl font-bold text-blue-800 mb-3 font-playfair">Your Profile</h3>
                    <img
                        src={userProfile?.profilePictureUrl || getPlaceholderImage(userProfile?.academicProfile?.name?.substring(0,1).toUpperCase() || 'A')}
                        alt="Academic Avatar"
                        className="rounded-full mx-auto mb-4 border-4 border-blue-300 object-cover w-24 h-24"
                    />
                    <p className="text-gray-800 font-semibold text-lg">Name: {userProfile?.academicProfile?.name || 'N/A'}</p>
                    <p className="text-gray-600 text-sm">Role: {userRole ? userRole.toUpperCase() : 'N/A'}</p>
                    <p className="text-gray-600 text-sm break-all">User ID: {userId || 'N/A'}</p>
                    <button onClick={() => setShowEditProfileModal(true)} className="mt-4 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full font-montserrat">Edit Profile</button>
                </div>
                {/* Projects for Review */}
                <div className="bg-yellow-50 p-6 rounded-2xl shadow-md border border-yellow-200">
                    <h3 className="text-xl font-bold text-yellow-800 mb-3 font-playfair">Projects to Review ({projectSubmissions.length})</h3>
                    <ul className="space-y-2">
                        {projectSubmissions.length === 0 ? (
                            <p className="text-gray-600 text-sm">No projects awaiting review.</p>
                        ) : (
                            projectSubmissions.slice(0, 3).map(project => (
                                <li key={project.id}>
                                    <p className="font-semibold text-gray-800">{project.projectTitle}</p>
                                    <p className="text-sm text-gray-600">Student: {project.studentName} | Status: {project.status}</p>
                                </li>
                            ))
                        )}
                    </ul>
                    <button onClick={() => setCurrentPage('projectMentorship')} className="mt-4 bg-yellow-600 hover:bg-yellow-700 text-white font-bold py-2 px-4 rounded-full font-montserrat">View All Projects</button>
                </div>
                {/* Scheduled Meetings */}
                <div className="bg-purple-50 p-6 rounded-2xl shadow-md border border-purple-200">
                    <h3 className="text-xl font-bold text-purple-800 mb-3 font-playfair">My Scheduled Meetings ({curriculumMeetings.filter(m => m.scheduledBy === userId).length})</h3>
                    <ul className="space-y-2">
                        {curriculumMeetings.filter(m => m.scheduledBy === userId).length === 0 ? (
                            <p className="text-gray-600 text-sm">No meetings scheduled by you.</p>
                        ) : (
                            curriculumMeetings.filter(m => m.scheduledBy === userId).slice(0, 3).map(meeting => (
                                <li key={meeting.id}>
                                    <p className="font-semibold text-gray-800">{meeting.title}</p>
                                    <p className="text-sm text-gray-600">{new Date(meeting.datetime).toLocaleString()}</p>
                                </li>
                            ))
                        )}
                    </ul>
                    <button onClick={() => setCurrentPage('curriculumMeetings')} className="mt-4 bg-purple-600 hover:bg-purple-700 text-white font-bold py-2 px-4 rounded-full font-montserrat">Manage Meetings</button>
                </div>
                {/* Quick Actions */}
                <div className="bg-green-50 p-6 rounded-2xl shadow-md border border-green-200">
                    <h3 className="text-xl font-bold text-green-800 mb-3 font-playfair">Quick Actions</h3>
                    <div className="flex flex-col space-y-3">
                        <button
                            onClick={() => { setShowAddMeetingModal(true); setEditingMeeting(null); setCurriculumMeeting({ title: '', datetime: '', type: 'Online', location: '', participants: '', agenda: '' }); }}
                            className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full font-montserrat"
                        >
                            Schedule New Meeting
                        </button>
                        <button
                            onClick={() => showNotification("Feature to assign mentors is under development.", 'info')}
                            className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full font-montserrat"
                        >
                            Assign Mentors
                        </button>
                    </div>
                </div>
            </div>
            <div className="mt-8">
                <h3 className="text-2xl font-bold text-blue-800 mb-4 font-playfair">Browse Companies</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {companies.map(company => (
                        <div key={company.id} className="bg-gray-50 p-4 rounded-lg shadow-sm border border-gray-200 flex items-center space-x-4">
                            <img
                                src={company.profilePictureUrl || getPlaceholderImage(company.name.substring(0,1).toUpperCase(), 60, 60)}
                                alt={`${company.name} Logo`}
                                className="w-16 h-16 rounded-full object-cover border-2 border-gray-300"
                            />
                            <div>
                                <h4 className="text-lg font-semibold text-gray-800">{company.name}</h4>
                                <p className="text-sm text-gray-600">{company.type} - {company.location}</p>
                                <button
                                    onClick={() => setCurrentPage('companyProfile')}
                                    className="text-blue-600 hover:underline text-sm mt-1"
                                >
                                    View Profile
                                </button>
                            </div>
                        </div>
                    ))}
                    {companies.length === 0 && <p className="text-gray-600 col-span-full text-center">No companies registered yet.</p>}
                </div>
            </div>
        </div>
    );

    const CompanyDashboardPage = () => (
        <div className="p-8 bg-white rounded-2xl shadow-xl animate-fade-in font-roboto">
            <h2 className="text-4xl font-bold text-center text-blue-800 mb-6 font-playfair">Company Dashboard</h2>
            <p className="text-lg text-gray-700 leading-relaxed mb-6 text-center">
                Welcome, Industry Partner! Manage job listings, courses, and workshops.
            </p>
            <div className="grid md:grid-cols-2 gap-6">
                {/* Profile Card */}
                <div className="bg-blue-50 p-6 rounded-2xl shadow-md border border-blue-200 text-center">
                    <h3 className="text-xl font-bold text-blue-800 mb-3 font-playfair">Your Company Profile</h3>
                    <img
                        src={userProfile?.profilePictureUrl || getPlaceholderImage(userProfile?.companyProfile?.name?.substring(0,1).toUpperCase() || 'C')}
                        alt="Company Avatar"
                        className="rounded-full mx-auto mb-4 border-4 border-blue-300 object-cover w-24 h-24"
                    />
                    <p className="text-gray-800 font-semibold text-lg">Name: {userProfile?.companyProfile?.name || 'N/A'}</p>
                    <p className="text-gray-600 text-sm">Role: {userRole ? userRole.toUpperCase() : 'N/A'}</p>
                    <p className="text-gray-600 text-sm break-all">User ID: {userId || 'N/A'}</p>
                    <button onClick={() => setShowEditProfileModal(true)} className="mt-4 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full font-montserrat">Edit Profile</button>
                </div>
                {/* Job Listings Posted */}
                <div className="bg-yellow-50 p-6 rounded-2xl shadow-md border border-yellow-200">
                    <h3 className="text-xl font-bold text-yellow-800 mb-3 font-playfair">Your Job Listings ({jobListings.filter(job => job.postedBy === userId).length})</h3>
                    <ul className="space-y-2">
                        {jobListings.filter(job => job.postedBy === userId).length === 0 ? (
                            <p className="text-gray-600 text-sm">No job listings posted by you.</p>
                        ) : (
                            jobListings.filter(job => job.postedBy === userId).slice(0, 3).map(job => (
                                <li key={job.id}>
                                    <p className="font-semibold text-gray-800">{job.title}</p>
                                    <p className="text-sm text-gray-600">Location: {job.location}</p>
                                </li>
                            ))
                        )}
                    </ul>
                    <button onClick={() => setCurrentPage('jobPortal')} className="mt-4 bg-yellow-600 hover:bg-yellow-700 text-white font-bold py-2 px-4 rounded-full font-montserrat">Manage Job Listings</button>
                </div>
                {/* Courses Offered */}
                <div className="bg-purple-50 p-6 rounded-2xl shadow-md border border-purple-200">
                    <h3 className="text-xl font-bold text-purple-800 mb-3 font-playfair">Courses You Offer ({shortCourses.filter(course => course.postedBy === userId).length})</h3>
                    <ul className="space-y-2">
                        {shortCourses.filter(course => course.postedBy === userId).length === 0 ? (
                            <p className="text-gray-600 text-sm">No courses offered by your company.</p>
                        ) : (
                            shortCourses.filter(course => course.postedBy === userId).slice(0, 3).map(course => (
                                <li key={course.id}>
                                    <p className="font-semibold text-gray-800">{course.title}</p>
                                    <p className="text-sm text-gray-600">Mode: {course.mode}</p>
                                </li>
                            ))
                        )}
                    </ul>
                    <button onClick={() => setCurrentPage('shortCourses')} className="mt-4 bg-purple-600 hover:bg-purple-700 text-white font-bold py-2 px-4 rounded-full font-montserrat">Manage Courses</button>
                </div>
                {/* Quick Actions */}
                <div className="bg-green-50 p-6 rounded-2xl shadow-md border border-green-200">
                    <h3 className="text-xl font-bold text-green-800 mb-3 font-playfair">Quick Actions</h3>
                    <div className="flex flex-col space-y-3">
                        <button
                            onClick={() => { setShowAddJobModal(true); setEditingJob(null); setNewJob({ title: '', company: '', location: '', description: '' }); }}
                            className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full font-montserrat"
                        >
                            Post New Job
                        </button>
                        <button
                            onClick={() => { setShowAddCourseModal(true); setEditingCourse(null); setNewCourse({ title: '', company: '', duration: '', mode: 'Online', certificate: true, description: '' }); }}
                            className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full font-montserrat"
                        >
                            Create New Course
                        </button>
                        <button
                            onClick={() => { setShowAddMeetingModal(true); setEditingMeeting(null); setCurriculumMeeting({ title: '', datetime: '', type: 'Online', location: '', participants: '', agenda: '' }); }}
                            className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full font-montserrat"
                        >
                            Schedule New Meeting
                        </button>
                        <button
                            onClick={() => { setShowAddWorkshopModal(true); setEditingWorkshop(null); setNewWorkshop({ title: '', date: '', time: '', speaker: '', description: '', videoUrl: '' }); }}
                            className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full font-montserrat"
                        >
                            Schedule New Workshop
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );

    const CompanyProfilePage = ({ companyProfile, userId }) => (
        <div className="p-8 bg-white rounded-2xl shadow-xl animate-fade-in font-roboto">
            <h2 className="text-4xl font-bold text-center text-blue-800 mb-6 font-playfair">Company Profile: {companyProfile.name}</h2>
            <div className="max-w-3xl mx-auto bg-blue-50 p-8 rounded-2xl shadow-md border border-blue-200">
                <div className="flex flex-col md:flex-row items-center md:items-start space-y-4 md:space-y-0 md:space-x-8">
                    <img
                        src={companyProfile.profilePictureUrl || getPlaceholderImage(companyProfile.name.substring(0,1).toUpperCase(), 150, 150)}
                        alt={`${companyProfile.name} Logo`}
                        className="rounded-full w-32 h-32 object-cover border-4 border-blue-300 shadow-lg"
                    />
                    <div className="text-center md:text-left">
                        <h3 className="text-3xl font-bold text-blue-800 mb-2 font-playfair">{companyProfile.name}</h3>
                        <p className="text-gray-700 text-lg mb-1"><strong>Industry:</strong> {companyProfile.type}</p>
                        <p className="text-gray-700 text-md mb-1"><strong>Scale:</strong> {companyProfile.scale}</p>
                        <p className="text-gray-700 text-md mb-1"><strong>Location:</strong> {companyProfile.location}</p>
                        <p className="text-gray-700 text-md mt-3"><strong>Short Description:</strong> {companyProfile.shortDescription}</p>
                        <p className="text-gray-700 text-md mt-1"><strong>Services:</strong> {companyProfile.services}</p>
                        {companyProfile.websiteLink && (
                            <p className="text-gray-700 text-md mt-1"><strong>Website:</strong> <a href={companyProfile.websiteLink} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">{companyProfile.websiteLink} <Globe className="inline-block w-4 h-4 ml-1" /></a></p>
                        )}
                        <p className="text-gray-700 text-md mt-1"><strong>Branches:</strong> {companyProfile.branches}</p>
                        <p className="text-gray-500 text-xs mt-4 break-all">Company User ID: {userId}</p>
                    </div>
                </div>
                <div className="mt-8 text-center">
                    <button
                        onClick={() => setCurrentPage('jobPortal')}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full font-montserrat mr-4"
                    >
                        View Job Listings
                    </button>
                    <button
                        onClick={() => setCurrentPage('shortCourses')}
                        className="bg-purple-600 hover:bg-purple-700 text-white font-bold py-2 px-4 rounded-full font-montserrat"
                    >
                        View Courses Offered
                    </button>
                </div>
            </div>
            <div className="text-center mt-8">
                <button
                    onClick={() => setCurrentPage('dashboard')}
                    className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold py-2 px-4 rounded-full flex items-center justify-center mx-auto transition-colors duration-200"
                >
                    <XCircle className="w-4 h-4 mr-2" />
                    Back to Dashboard
                </button>
            </div>
        </div>
    );


    const AboutPage = () => (
        <div className="p-8 bg-white rounded-2xl shadow-xl animate-fade-in font-roboto">
            <h2 className="text-4xl font-bold text-center text-blue-800 mb-6 font-playfair">About Uni2Work</h2>
            <p className="text-lg text-gray-700 leading-relaxed mb-6 text-center">
                Uni2Work is a pioneering platform dedicated to fostering a seamless collaboration between academia and industry.
                Our goal is to empower graduates by equipping them with the essential knowledge, skills, and real-world experience
                needed to excel in today's dynamic job market.
            </p>
            <p className="text-md text-gray-600 leading-relaxed mb-6">
                We believe in transforming academic learning from static to dynamic and workforce-ready. Through features like
                curriculum alignment meetings, skill-based short courses, comprehensive job portals, mentorship for senior projects,
                and insightful awareness workshops, Uni2Work enables colleges and businesses to co-create value, ensuring students
                are prepared to spearhead innovation and expansion.
            </p>
            <div className="text-center mt-8">
                <h3 className="text-2xl font-bold text-blue-700 mb-4 font-playfair">Our Commitment</h3>
                <ul className="list-disc list-inside text-left inline-block text-gray-700">
                    <li className="mb-2">Bridging the gap between education and industry needs.</li>
                    <li className="mb-2">Providing practical skill development and real-world exposure.</li>
                    <li className="mb-2">Facilitating early career opportunities for students.</li>
                    <li className="mb-2">Fostering a community of continuous learning and professional growth.</li>
                </ul>
            </div>
        </div>
    );

    const ContactPage = () => {
        const [contactName, setContactName] = useState('');
        const [contactEmail, setContactEmail] = useState('');
        const [contactMessage, setContactMessage] = useState('');

        const handleSubmitContact = (e) => {
            e.preventDefault();
            console.log("Contact Form Submitted:", { contactName, contactEmail, contactMessage });
            showNotification("Your message has been sent! We'll get back to you soon.", 'success');
            setContactName('');
            setContactEmail('');
            setContactMessage('');
        };

        return (
            <div className="p-8 bg-white rounded-2xl shadow-xl animate-fade-in font-roboto">
                <h2 className="text-4xl font-bold text-center text-blue-800 mb-6 font-playfair">Contact Us</h2>
                <p className="text-lg text-gray-700 leading-relaxed mb-6 text-center">
                    We'd love to hear from you! Whether you have questions, feedback, or partnership inquiries, feel free to reach out.
                </p>
                <div className="max-w-md mx-auto bg-blue-50 p-6 rounded-2xl shadow-md">
                    <form onSubmit={handleSubmitContact} className="space-y-4">
                        <div>
                            <label htmlFor="name" className="block text-gray-700 text-sm font-bold mb-2">Your Name</label>
                            <input
                                type="text"
                                id="name"
                                className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                placeholder="John Doe"
                                value={contactName}
                                onChange={(e) => setContactName(e.target.value)}
                                required
                            />
                        </div>
                        <div>
                            <label htmlFor="email" className="block text-gray-700 text-sm font-bold mb-2">Your Email</label>
                            <input
                                type="email"
                                id="email"
                                className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                placeholder="john.doe@example.com"
                                value={contactEmail}
                                onChange={(e) => setContactEmail(e.target.value)}
                                required
                            />
                        </div>
                        <div>
                            <label htmlFor="message" className="block text-gray-700 text-sm font-bold mb-2">Message</label>
                            <textarea
                                id="message"
                                rows="5"
                                className="shadow appearance-none border rounded-lg w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-500 font-montserrat"
                                placeholder="Your message here..."
                                value={contactMessage}
                                onChange={(e) => setContactMessage(e.target.value)}
                                required
                            ></textarea>
                        </div>
                        <button
                            type="submit"
                            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline transition-colors duration-200 w-full font-montserrat"
                        >
                            Send Message
                        </button>
                    </form>
                </div>
                <div className="text-center mt-8 text-gray-700">
                    <p><strong>Email:</strong> info@uni2work.com</p>
                    <p><strong>Phone:</strong> +94 11 234 5678</p>
                    <p><strong>Address:</strong> Rajarata University, Mihintale, Sri Lanka</p>
                </div>
            </div>
        );
    };

    // --- Conditional Page Rendering ---
    const renderPageContent = () => {
        if (!isFirebaseReady) {
            return (
                <div className="text-center text-blue-600 text-2xl font-semibold py-20">
                    <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-blue-600 mx-auto mb-4"></div>
                    Initializing Application...
                </div>
            );
        }

        if (!userId || userRole === null) {
            return (
                <LoginPage
                    auth={auth}
                    db={db}
                    appId={appId}
                    setUserId={setUserId}
                    setUserRole={setUserRole}
                    showNotification={showNotification}
                    onLoginSuccess={handleLoginSuccess}
                />
            );
        }

        switch (currentPage) {
            case 'home':
                return <HomePage />;
            case 'features':
                return <FeaturesPage setCurrentPage={setCurrentPage} />;
            case 'jobPortal':
                return <JobPortalPage setCurrentPage={setCurrentPage} />;
            case 'shortCourses':
                return <ShortCoursesPage setCurrentPage={setCurrentPage} />;
            case 'workshopsVideos':
                return <WorkshopsVideosPage setCurrentPage={setCurrentPage} />;
            case 'curriculumMeetings':
                return <CurriculumMeetingsPage
                    setCurrentPage={setCurrentPage}
                    curriculumMeetings={curriculumMeetings}
                    handleCurriculumSubmit={handleCurriculumSubmit}
                    curriculumMeeting={curriculumMeeting}
                    setCurriculumMeeting={setCurriculumMeeting}
                    userRole={userRole}
                    loading={loading}
                    handleEditMeetingClick={handleEditMeetingClick}
                    handleDeleteMeeting={handleDeleteMeeting}
                />;
            case 'projectMentorship':
                return <ProjectMentorshipPage
                    setCurrentPage={setCurrentPage}
                    projectSubmissions={projectSubmissions}
                    handleProjectSubmit={handleProjectSubmit}
                    projectSubmission={projectSubmission}
                    setProjectSubmission={setProjectSubmission}
                    userRole={userRole}
                    loading={loading}
                />;
            case 'suggestions':
                return <SuggestionsPage
                    handleSubmitSuggestion={handleSubmitSuggestion}
                    suggestions={suggestions}
                    loading={loading}
                    userRole={userRole}
                    setCurrentPage={setCurrentPage}
                />;
            case 'chat':
                return <ChatPage
                    chatMessages={chatMessages}
                    chatMessageInput={chatMessageInput}
                    setChatMessageInput={setChatMessageInput}
                    handleSendMessage={handleSendMessage}
                    isAnonymousChat={isAnonymousChat}
                    setIsAnonymousChat={setIsAnonymousChat}
                    userId={userId}
                    userProfile={userProfile}
                    loading={loading}
                    chatContainerRef={chatContainerRef}
                    setCurrentPage={setCurrentPage}
                />;
            case 'dashboard':
                if (userRole === 'student') {
                    return <StudentDashboardPage />;
                } else if (userRole === 'academic') {
                    return <AcademicDashboardPage />;
                } else if (userRole === 'company') {
                    return <CompanyDashboardPage />;
                }
                return (
                    <div className="text-center py-20">
                        <h2 className="text-3xl font-bold text-gray-700 mb-4 font-playfair">Dashboard</h2>
                        <p className="text-lg text-gray-600">Your role ({userRole ? userRole.toUpperCase() : 'N/A'}) does not have a dedicated dashboard yet. Explore other sections!</p>
                    </div>
                );
            case 'companyProfile':
                if (userProfile && userProfile.companyProfile) {
                    return <CompanyProfilePage companyProfile={userProfile.companyProfile} userId={userId} />;
                }
                return (
                    <div className="text-center py-20">
                        <h2 className="text-3xl font-bold text-gray-700 mb-4 font-playfair">Company Profile Not Found</h2>
                        <p className="text-lg text-gray-600">Please ensure your company profile is complete.</p>
                        <button onClick={() => setCurrentPage('dashboard')} className="mt-4 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full font-montserrat">Back to Dashboard</button>
                    </div>
                );
            case 'about':
                return <AboutPage />;
            case 'contact':
                return <ContactPage />;
            default:
                return <HomePage />;
        }
    };

    return (
        <div className="min-h-screen flex flex-col font-roboto bg-gray-100">
            <script src="https://cdn.tailwindcss.com"></script>
            <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700&family=Roboto:wght@300;400;500;700&family=Montserrat:wght@400;600;700&display=swap" rel="stylesheet" />
            <style>
                {`
                body {
                    font-family: 'Roboto', sans-serif;
                }
                .font-playfair {
                    font-family: 'Playfair Display', serif;
                }
                .font-montserrat {
                    font-family: 'Montserrat', sans-serif;
                }
                .nav-button {
                    @apply px-4 py-2 rounded-full text-white font-montserrat relative overflow-hidden flex items-center justify-center;
                    transition: all 0.3s ease-in-out;
                    z-index: 0;
                }
                .nav-button::before {
                    content: '';
                    @apply absolute inset-0 bg-blue-600 opacity-0 transform scale-x-0 origin-left rounded-full;
                    transition: all 0.3s ease-in-out;
                    z-index: -1;
                }
                .nav-button:hover::before {
                    @apply opacity-100 scale-x-100;
                }
                .nav-button:hover {
                    @apply text-white;
                    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.2);
                }
                .animate-fade-in {
                    animation: fadeIn 0.5s ease-out forwards;
                }
                .animate-scale-in {
                    animation: scaleIn 0.3s ease-out forwards;
                }
                @keyframes fadeIn {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                @keyframes scaleIn {
                    from { opacity: 0; transform: scale(0.9); }
                    to { opacity: 1; transform: scale(1); }
                }
                .dropdown-item {
                    @apply block w-full text-left px-4 py-2 text-gray-800 hover:bg-blue-100 hover:text-blue-700 rounded-md transition-colors duration-200 font-montserrat;
                }
                .animate-fade-in-down {
                    animation: fadeInDown 0.3s ease-out forwards;
                }
                @keyframes fadeInDown {
                    from { opacity: 0; transform: translateY(-10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .aspect-video {
                    aspect-ratio: 16 / 9;
                }
                `}
            </style>
            {currentPage !== 'login' && <Header />}
            <main className="flex-grow container mx-auto p-4 md:p-8">
                {renderPageContent()}
            </main>
            {currentPage !== 'login' && <Footer />}
            <AddJobModal
                showAddJobModal={showAddJobModal}
                setShowAddJobModal={setShowAddJobModal}
                newJob={newJob}
                setNewJob={setNewJob}
                handleAddJob={handleAddJob}
                addJobModalRef={addJobModalRef}
                loading={loading}
                editingJob={editingJob}
                setEditingJob={setEditingJob}
            />
            <AddCourseModal
                showAddCourseModal={showAddCourseModal}
                setShowAddCourseModal={setShowAddCourseModal}
                newCourse={newCourse}
                setNewCourse={setNewCourse}
                handleAddCourse={handleAddCourse}
                addCourseModalRef={addCourseModalRef}
                loading={loading}
                editingCourse={editingCourse}
                setEditingCourse={setEditingCourse}
            />
            <AddMeetingModal
                showAddMeetingModal={showAddMeetingModal}
                setShowAddMeetingModal={setShowAddMeetingModal}
                curriculumMeeting={curriculumMeeting}
                setCurriculumMeeting={setCurriculumMeeting}
                handleCurriculumSubmit={handleCurriculumSubmit}
                addMeetingModalRef={addMeetingModalRef}
                loading={loading}
                editingMeeting={editingMeeting}
                setEditingMeeting={setEditingMeeting}
            />
            <AddWorkshopModal
                showAddWorkshopModal={showAddWorkshopModal}
                setShowAddWorkshopModal={setShowAddWorkshopModal}
                newWorkshop={newWorkshop}
                setNewWorkshop={setNewWorkshop}
                handleAddWorkshop={handleAddWorkshop}
                addWorkshopModalRef={addWorkshopModalRef}
                loading={loading}
                editingWorkshop={editingWorkshop}
                setEditingWorkshop={setEditingWorkshop}
            />
            <EditProfileModal
                showEditProfileModal={showEditProfileModal}
                setShowEditProfileModal={setShowEditProfileModal}
                userProfile={userProfile}
                setUserProfile={setUserProfile}
                handleUpdateProfile={handleUpdateProfile}
                editProfileModalRef={editProfileModalRef}
                loading={loading}
                profilePictureFile={profilePictureFile}
                setProfilePictureFile={setProfilePictureFile}
                userRole={userRole}
            />
            <NotificationToast message={notification.message} type={notification.type} />
        </div>
    );
};

export default App;
