import React, { useState, useEffect } from 'react';
import {
    Box,
    Card,
    CardContent,
    Typography,
    Grid,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Button,
    Chip,
    Avatar,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    IconButton,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    CircularProgress,
    Alert,
    Divider,
    LinearProgress,
    Tooltip
} from '@mui/material';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip as ChartTooltip,
    Legend,
    ArcElement,
    PointElement,
    LineElement,
    Filler
} from 'chart.js';
import { Bar, Pie, Line, Doughnut } from 'react-chartjs-2';
import {
    Assessment as AssessmentIcon,
    School as SchoolIcon,
    People as PeopleIcon,
    TrendingUp as TrendingUpIcon,
    Download as DownloadIcon,
    Refresh as RefreshIcon,
    Visibility as VisibilityIcon,
    Schedule as ScheduleIcon,
    Group as GroupIcon,
    BookmarkBorder as BookmarkIcon,
    CheckCircle as CheckCircleIcon,
    Cancel as CancelIcon,
    Timeline as TimelineIcon
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import axios from 'axios';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

// Register Chart.js components
ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    ChartTooltip,
    Legend,
    ArcElement,
    PointElement,
    LineElement,
    Filler
);

const Reports = () => {
    const { darkMode } = useThemeContext();
    const [loading, setLoading] = useState(false);
    const [analytics, setAnalytics] = useState(null);
    const [classesReport, setClassesReport] = useState(null);
    const [studentsReport, setStudentsReport] = useState(null);
    const [selectedReport, setSelectedReport] = useState('analytics');
    const [period, setPeriod] = useState('monthly');
    const [year, setYear] = useState(new Date().getFullYear());
    const [month, setMonth] = useState(new Date().getMonth() + 1);
    const [previewDialog, setPreviewDialog] = useState(false);
    const [reportPreview, setReportPreview] = useState(null);
    const [aiInsights, setAiInsights] = useState(null);
    const [downloadLoading, setDownloadLoading] = useState(false);
    const [autoReport, setAutoReport] = useState(null);
    const [reportGenerating, setReportGenerating] = useState(false);

    // User-friendly color schemes - softer, more accessible colors
    const chartColors = darkMode 
        ? ['rgba(77, 166, 253, 0.7)', 'rgba(98, 209, 134, 0.7)', 'rgba(255, 171, 76, 0.7)', 'rgba(255, 107, 129, 0.7)', 'rgba(162, 155, 254, 0.7)', 'rgba(101, 188, 246, 0.7)']
        : ['rgba(59, 130, 246, 0.8)', 'rgba(34, 197, 94, 0.8)', 'rgba(251, 146, 60, 0.8)', 'rgba(239, 68, 68, 0.8)', 'rgba(139, 92, 246, 0.8)', 'rgba(6, 182, 212, 0.8)'];

    const chartBorderColors = darkMode 
        ? ['#4DA6FD', '#62D186', '#FFAB4C', '#FF6B81', '#A29BFE', '#65BCF6']
        : ['#3B82F6', '#22C55E', '#FB923C', '#EF4444', '#8B5CF6', '#06B6D4'];

    // Chart options
    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'top',
                labels: {
                    color: darkMode ? '#ffffff' : '#000000',
                    usePointStyle: true,
                    padding: 20
                }
            },
            tooltip: {
                backgroundColor: darkMode ? 'rgba(0,0,0,0.8)' : 'rgba(255,255,255,0.9)',
                titleColor: darkMode ? '#ffffff' : '#000000',
                bodyColor: darkMode ? '#ffffff' : '#000000',
                borderColor: darkMode ? '#333' : '#ddd',
                borderWidth: 1
            }
        },
        scales: {
            x: {
                ticks: {
                    color: darkMode ? '#ffffff' : '#000000'
                },
                grid: {
                    color: darkMode ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'
                }
            },
            y: {
                ticks: {
                    color: darkMode ? '#ffffff' : '#000000'
                },
                grid: {
                    color: darkMode ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'
                }
            }
        }
    };

    const pieOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'bottom',
                labels: {
                    color: darkMode ? '#ffffff' : '#000000',
                    usePointStyle: true,
                    padding: 20
                }
            },
            tooltip: {
                backgroundColor: darkMode ? 'rgba(0,0,0,0.8)' : 'rgba(255,255,255,0.9)',
                titleColor: darkMode ? '#ffffff' : '#000000',
                bodyColor: darkMode ? '#ffffff' : '#000000'
            }
        }
    };

    useEffect(() => {
        loadAnalytics();
    }, []);

    useEffect(() => {
        if (selectedReport === 'classes') {
            loadClassesReport();
        } else if (selectedReport === 'students') {
            loadStudentsReport();
        }
    }, [selectedReport, period, year, month]);

    const loadAnalytics = async () => {
        try {
            setLoading(true);
            const response = await axios.get('/api/reports/analytics', {
                headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
            });
            setAnalytics(response.data.data);
            // Generate AI insights
            const insights = generateAIInsights(response.data.data);
            setAiInsights(insights);
            // Generate automatic report
            setReportGenerating(true);
            setTimeout(() => {
                const autoGeneratedReport = generateAutoReport(response.data.data, 'analytics');
                setAutoReport(autoGeneratedReport);
                setReportGenerating(false);
            }, 1000);
        } catch (error) {
            console.error('Error loading analytics:', error);
        } finally {
            setLoading(false);
        }
    };

    const loadClassesReport = async () => {
        try {
            setLoading(true);
            const response = await axios.get('/api/reports/classes', {
                params: { period, year, month },
                headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
            });
            setClassesReport(response.data.data);
            // Generate automatic report for classes
            setReportGenerating(true);
            setTimeout(() => {
                const autoGeneratedReport = generateAutoReport(response.data.data, 'classes');
                setAutoReport(autoGeneratedReport);
                setReportGenerating(false);
            }, 1000);
        } catch (error) {
            console.error('Error loading classes report:', error);
        } finally {
            setLoading(false);
        }
    };

    const loadStudentsReport = async () => {
        try {
            setLoading(true);
            const response = await axios.get('/api/reports/students', {
                params: { period, year, month },
                headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
            });
            setStudentsReport(response.data.data);
            // Generate automatic report for students
            setReportGenerating(true);
            setTimeout(() => {
                const autoGeneratedReport = generateAutoReport(response.data.data, 'students');
                setAutoReport(autoGeneratedReport);
                setReportGenerating(false);
            }, 1000);
        } catch (error) {
            console.error('Error loading students report:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleGenerateReport = () => {
        if (selectedReport === 'analytics') {
            loadAnalytics();
        } else if (selectedReport === 'classes') {
            loadClassesReport();
        } else if (selectedReport === 'students') {
            loadStudentsReport();
        }
    };

    const handlePreviewReport = (reportData) => {
        setReportPreview(reportData);
        setPreviewDialog(true);
    };

    const generateAIInsights = (data) => {
        // AI-powered analysis - can be replaced with actual AI model
        const insights = [];
        
        if (data.summary) {
            const { totalClasses, activeClasses, totalStudents, activeStudents, classUtilization, studentRetention } = data.summary;
            
            // Performance Analysis
            if (parseFloat(classUtilization) > 80) {
                insights.push({
                    type: 'success',
                    title: 'Excellent Class Utilization',
                    description: `Your class utilization rate of ${classUtilization}% is excellent! Most of your classes are actively being used.`
                });
            } else if (parseFloat(classUtilization) < 50) {
                insights.push({
                    type: 'warning',
                    title: 'Low Class Utilization',
                    description: `Class utilization is at ${classUtilization}%. Consider reviewing inactive classes or promoting underutilized ones.`
                });
            }
            
            // Student Retention Analysis
            if (parseFloat(studentRetention) > 85) {
                insights.push({
                    type: 'success',
                    title: 'Strong Student Retention',
                    description: `Your student retention rate of ${studentRetention}% indicates high student satisfaction and engagement.`
                });
            } else if (parseFloat(studentRetention) < 70) {
                insights.push({
                    type: 'error',
                    title: 'Student Retention Needs Attention',
                    description: `Student retention is at ${studentRetention}%. Consider implementing engagement strategies to improve retention.`
                });
            }
            
            // Growth Analysis
            if (totalStudents > totalClasses * 10) {
                insights.push({
                    type: 'info',
                    title: 'High Student-to-Class Ratio',
                    description: `You have ${Math.round(totalStudents/totalClasses)} students per class on average. Consider adding more classes if demand is high.`
                });
            }
        }
        
        if (data.monthlyTrends) {
            const recentGrowth = data.monthlyTrends.slice(-2);
            if (recentGrowth.length === 2) {
                const growthRate = ((recentGrowth[1].studentsEnrolled - recentGrowth[0].studentsEnrolled) / recentGrowth[0].studentsEnrolled * 100);
                if (growthRate > 20) {
                    insights.push({
                        type: 'success',
                        title: 'Rapid Growth Detected',
                        description: `Student enrollment grew by ${growthRate.toFixed(1)}% last month. Great momentum!`
                    });
                } else if (growthRate < -10) {
                    insights.push({
                        type: 'warning',
                        title: 'Enrollment Decline',
                        description: `Student enrollment decreased by ${Math.abs(growthRate).toFixed(1)}% last month. Review marketing strategies.`
                    });
                }
            }
        }
        
        return insights;
    };

    const generateAutoReport = (data, reportType) => {
        const currentDate = new Date().toLocaleDateString('en-US', { 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        });
        
        let report = {
            title: `Automated ${reportType.charAt(0).toUpperCase() + reportType.slice(1)} Report`,
            generatedDate: currentDate,
            executiveSummary: '',
            detailedAnalysis: '',
            keyFindings: [],
            recommendations: [],
            futurePredictions: []
        };

        if (reportType === 'analytics' && data.summary) {
            const { totalClasses, activeClasses, totalStudents, activeStudents, classUtilization, studentRetention } = data.summary;
            
            // Executive Summary
            report.executiveSummary = `This comprehensive analytics report provides an overview of the educational institution's performance as of ${currentDate}. The analysis covers ${totalClasses} total classes with ${totalStudents} enrolled students, revealing key insights about operational efficiency and student engagement patterns.`;

            // Detailed Analysis
            report.detailedAnalysis = `
**Operational Overview:**
The institution currently manages ${totalClasses} classes, of which ${activeClasses} are actively running, resulting in a class utilization rate of ${classUtilization}%. This indicates ${parseFloat(classUtilization) > 75 ? 'excellent' : parseFloat(classUtilization) > 50 ? 'moderate' : 'low'} operational efficiency.

**Student Engagement Metrics:**
With ${totalStudents} total enrolled students and ${activeStudents} actively participating, the student retention rate stands at ${studentRetention}%. This ${parseFloat(studentRetention) > 80 ? 'strong' : parseFloat(studentRetention) > 60 ? 'moderate' : 'concerning'} retention rate ${parseFloat(studentRetention) > 80 ? 'demonstrates excellent student satisfaction and engagement' : parseFloat(studentRetention) > 60 ? 'suggests room for improvement in student engagement strategies' : 'requires immediate attention and intervention strategies'}.

**Trend Analysis:**
${data.monthlyTrends ? `Over the past six months, the institution has shown ${analyzeTrends(data.monthlyTrends)}. ` : ''}The subject distribution analysis reveals ${data.subjectDistribution ? analyzeSubjectBalance(data.subjectDistribution) : 'a balanced curriculum approach'}.
            `;

            // Key Findings
            report.keyFindings = [
                `Class utilization efficiency: ${classUtilization}% - ${parseFloat(classUtilization) > 75 ? 'Excellent performance' : parseFloat(classUtilization) > 50 ? 'Moderate performance with room for improvement' : 'Below optimal levels, requires attention'}`,
                `Student retention effectiveness: ${studentRetention}% - ${parseFloat(studentRetention) > 80 ? 'Strong student satisfaction' : parseFloat(studentRetention) > 60 ? 'Moderate engagement levels' : 'Critical retention challenges'}`,
                `Teacher-to-student ratio: ${totalClasses > 0 ? Math.round(totalStudents/totalClasses) : 0} students per class - ${totalClasses > 0 && Math.round(totalStudents/totalClasses) < 25 ? 'Optimal class sizes for personalized attention' : 'High student-to-class ratio may impact individual attention'}`,
                `Active vs. Total comparison: ${Math.round((activeClasses/totalClasses)*100)}% class activation rate indicates ${Math.round((activeClasses/totalClasses)*100) > 80 ? 'efficient resource utilization' : 'potential for better resource optimization'}`
            ];

            // Recommendations
            if (parseFloat(classUtilization) < 50) {
                report.recommendations.push("🎯 **Optimize Class Utilization**: Review underperforming classes and consider consolidation or enhanced marketing strategies to increase enrollment.");
            }
            if (parseFloat(studentRetention) < 70) {
                report.recommendations.push("💡 **Enhance Student Engagement**: Implement student feedback systems, improve course content quality, and introduce retention-focused initiatives.");
            }
            if (totalStudents > totalClasses * 25) {
                report.recommendations.push("📚 **Expand Class Offerings**: High student-to-class ratio suggests demand for additional classes. Consider hiring more instructors or opening new class sections.");
            }
            if (parseFloat(classUtilization) > 90) {
                report.recommendations.push("🚀 **Scale Operations**: Excellent utilization indicates growth potential. Consider expanding to new subjects or opening additional campuses.");
            }

            // Future Predictions
            report.futurePredictions = [
                `📈 **Enrollment Projection**: Based on current trends, expect ${predictEnrollmentGrowth(data.monthlyTrends)}% growth in student enrollment over the next quarter.`,
                `💼 **Resource Requirements**: Current utilization patterns suggest ${parseFloat(classUtilization) > 80 ? 'need for additional teaching resources within 3-6 months' : 'current resources are sufficient for near-term growth'}.`,
                `🎯 **Strategic Focus Areas**: Priority should be given to ${parseFloat(studentRetention) < 70 ? 'student retention strategies' : parseFloat(classUtilization) < 60 ? 'class utilization improvement' : 'sustainable growth planning'}.`
            ];
        }

        if (reportType === 'classes' && data.summary) {
            // Classes-specific report generation
            report.executiveSummary = `This detailed classes report analyzes the performance and characteristics of ${data.summary.totalClasses} classes during the selected ${period} period. The analysis provides insights into enrollment patterns, resource allocation, and operational efficiency.`;
            
            report.detailedAnalysis = `
**Class Performance Overview:**
During the analyzed ${period} period, the institution operated ${data.summary.totalClasses} classes with a total enrollment of ${data.summary.totalEnrollments} students. This represents an average of ${Math.round(data.summary.totalEnrollments/data.summary.totalClasses)} students per class.

**Subject Distribution Analysis:**
${data.summary.subjectDistribution ? 'Subject offerings show ' + (data.summary.subjectDistribution.length > 3 ? 'diverse curriculum coverage across multiple disciplines' : 'focused approach on core subjects') : 'Balanced subject offering across curriculum.'}

**Status and Efficiency Metrics:**
${data.summary.statusDistribution ? 'Class status distribution indicates ' + (data.summary.statusDistribution.find(s => s.status === 'active')?.count > data.summary.totalClasses * 0.8 ? 'high operational efficiency' : 'opportunities for optimization') : 'Classes maintain consistent operational status.'}
            `;

            report.keyFindings = [
                `Total classes analyzed: ${data.summary.totalClasses} for ${period} period`,
                `Average enrollment per class: ${Math.round(data.summary.totalEnrollments/data.summary.totalClasses)} students`,
                `Most popular subjects: ${data.summary.subjectDistribution ? data.summary.subjectDistribution.sort((a,b) => b.count - a.count).slice(0,2).map(s => s.subject).join(', ') : 'Varied curriculum'}`,
                `Class efficiency: ${data.summary.totalEnrollments > data.summary.totalClasses * 15 ? 'High demand indicates successful program delivery' : 'Moderate enrollment suggests opportunities for improvement'}`
            ];
        }

        if (reportType === 'students' && data.summary) {
            // Students-specific report generation
            report.executiveSummary = `This comprehensive students report examines the performance and engagement patterns of ${data.summary.totalStudents} students during the selected ${period} period. The analysis covers attendance rates, enrollment patterns, and student success metrics.`;
            
            report.detailedAnalysis = `
**Student Performance Overview:**
The analyzed period shows ${data.summary.totalStudents} students with an average attendance rate of ${data.summary.averageAttendanceRate}%. This ${parseFloat(data.summary.averageAttendanceRate) > 80 ? 'excellent' : parseFloat(data.summary.averageAttendanceRate) > 65 ? 'good' : 'concerning'} attendance pattern indicates ${parseFloat(data.summary.averageAttendanceRate) > 80 ? 'high student engagement and course satisfaction' : parseFloat(data.summary.averageAttendanceRate) > 65 ? 'moderate engagement with room for improvement' : 'potential issues with course relevance or student motivation'}.

**Enrollment Analysis:**
${data.summary.enrollmentsByStatus ? 'Enrollment status analysis shows ' + (data.summary.enrollmentsByStatus.find(s => s.enrollment_status === 'active')?.count / data.summary.totalStudents > 0.8 ? 'strong student commitment with high active enrollment rates' : 'mixed enrollment patterns suggesting need for retention strategies') : 'Students show consistent enrollment patterns.'}

**Engagement Patterns:**
${data.summary.enrollmentsByType ? 'Student enrollment types demonstrate ' + (data.summary.enrollmentsByType.length > 2 ? 'flexible program accessibility with multiple enrollment options' : 'streamlined enrollment approach') : 'Diverse enrollment types indicate flexible program offerings.'}
            `;

            report.keyFindings = [
                `Total students analyzed: ${data.summary.totalStudents} during ${period} period`,
                `Average attendance rate: ${data.summary.averageAttendanceRate}% - ${parseFloat(data.summary.averageAttendanceRate) > 80 ? 'Excellent engagement' : parseFloat(data.summary.averageAttendanceRate) > 65 ? 'Good participation' : 'Needs attention'}`,
                `Enrollment diversity: ${data.summary.enrollmentsByType ? data.summary.enrollmentsByType.length + ' different enrollment types' : 'Standard enrollment patterns'}`,
                `Student retention: ${data.summary.enrollmentsByStatus ? Math.round((data.summary.enrollmentsByStatus.find(s => s.enrollment_status === 'active')?.count || 0) / data.summary.totalStudents * 100) + '% of students remain actively enrolled' : 'Stable enrollment base'}`
            ];
        }

        return report;
    };

    // Helper functions for report generation
    const analyzeTrends = (trends) => {
        if (!trends || trends.length < 2) return 'stable performance patterns';
        const recent = trends.slice(-2);
        const growth = ((recent[1].studentsEnrolled - recent[0].studentsEnrolled) / recent[0].studentsEnrolled * 100);
        return growth > 10 ? 'strong upward growth trajectory' : growth > 0 ? 'steady positive growth' : growth > -10 ? 'minor fluctuations' : 'declining enrollment trends requiring attention';
    };

    const analyzeSubjectBalance = (subjects) => {
        if (!subjects || subjects.length === 0) return 'no subject data available';
        const totalCount = subjects.reduce((sum, s) => sum + parseInt(s.count), 0);
        const balanced = subjects.every(s => parseInt(s.count) / totalCount > 0.1);
        return balanced ? 'well-balanced subject distribution promoting comprehensive education' : 'concentrated focus on specific subjects with opportunities for curriculum diversification';
    };

    const predictEnrollmentGrowth = (trends) => {
        if (!trends || trends.length < 3) return 5; // Default prediction
        const recentTrends = trends.slice(-3);
        const avgGrowth = recentTrends.reduce((sum, trend, idx) => {
            if (idx === 0) return 0;
            return sum + ((trend.studentsEnrolled - recentTrends[idx-1].studentsEnrolled) / recentTrends[idx-1].studentsEnrolled * 100);
        }, 0) / (recentTrends.length - 1);
        return Math.max(0, Math.min(50, Math.round(avgGrowth)));
    };

    const handleDownloadReport = async () => {
        setDownloadLoading(true);
        try {
            const reportElement = document.getElementById('report-content');
            if (!reportElement) return;

            // Create PDF
            const canvas = await html2canvas(reportElement, {
                scale: 2,
                useCORS: true,
                allowTaint: true
            });
            
            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF('p', 'mm', 'a4');
            
            const imgWidth = 210;
            const pageHeight = 295;
            const imgHeight = (canvas.height * imgWidth) / canvas.width;
            let heightLeft = imgHeight;
            
            let position = 0;
            
            // Add title page
            pdf.setFontSize(20);
            pdf.text('Auto Generated Report', 20, 30);
            pdf.setFontSize(12);
            pdf.text(`Generated on: ${new Date().toLocaleDateString()}`, 20, 40);
            pdf.text(`Report Type: ${selectedReport}`, 20, 50);
            
            if (analytics?.creatorInfo) {
                pdf.text(`Created by: ${analytics.creatorInfo.name}`, 20, 60);
                pdf.text(`Role: ${analytics.creatorInfo.role}`, 20, 70);
            }
            
            pdf.addPage();
            
            // Add the report content
            pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
            heightLeft -= pageHeight;
            
            while (heightLeft >= 0) {
                position = heightLeft - imgHeight;
                pdf.addPage();
                pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
                heightLeft -= pageHeight;
            }
            
            // Add AI insights page if available
            if (aiInsights && aiInsights.length > 0) {
                pdf.addPage();
                pdf.setFontSize(16);
                pdf.text('AI-Powered Insights', 20, 30);
                
                let yPosition = 50;
                aiInsights.forEach((insight, index) => {
                    pdf.setFontSize(14);
                    pdf.text(`${index + 1}. ${insight.title}`, 20, yPosition);
                    yPosition += 10;
                    
                    pdf.setFontSize(10);
                    const splitDescription = pdf.splitTextToSize(insight.description, 170);
                    pdf.text(splitDescription, 20, yPosition);
                    yPosition += splitDescription.length * 5 + 10;
                    
                    if (yPosition > 250) {
                        pdf.addPage();
                        yPosition = 30;
                    }
                });
            }
            
            // Save the PDF
            const fileName = `report-${selectedReport}-${new Date().toISOString().split('T')[0]}.pdf`;
            pdf.save(fileName);
            
        } catch (error) {
            console.error('Error generating PDF:', error);
            alert('Error generating PDF. Please try again.');
        } finally {
            setDownloadLoading(false);
        }
    };

    const renderStatsCard = (title, value, subtitle, icon, color) => (
        <Card 
            sx={{ 
                height: '100%',
                background: darkMode 
                    ? `linear-gradient(135deg, ${color}20 0%, ${color}10 100%)`
                    : `linear-gradient(135deg, ${color}15 0%, ${color}05 100%)`,
                border: `1px solid ${color}30`,
                transition: 'all 0.3s ease',
                '&:hover': {
                    transform: 'translateY(-4px)',
                    boxShadow: `0 8px 25px ${color}25`
                }
            }}
        >
            <CardContent>
                <Box display="flex" alignItems="center" justifyContent="space-between">
                    <Box>
                        <Typography variant="h4" fontWeight="bold" color={color}>
                            {value}
                        </Typography>
                        <Typography variant="h6" color="text.primary" fontWeight="600">
                            {title}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                            {subtitle}
                        </Typography>
                    </Box>
                    <Avatar sx={{ bgcolor: color, width: 56, height: 56 }}>
                        {icon}
                    </Avatar>
                </Box>
            </CardContent>
        </Card>
    );

    const createChartData = (data, labelKey, valueKey, label) => {
        return {
            labels: data.map(item => item[labelKey]),
            datasets: [{
                label: label,
                data: data.map(item => parseInt(item[valueKey])),
                backgroundColor: chartColors,
                borderColor: chartBorderColors,
                borderWidth: 2
            }]
        };
    };

    const createLineChartData = (trends) => {
        return {
            labels: trends.map(item => item.month),
            datasets: [
                {
                    label: 'Classes Created',
                    data: trends.map(item => item.classesCreated),
                    borderColor: chartBorderColors[0],
                    backgroundColor: chartColors[0],
                    fill: true,
                    tension: 0.4
                },
                {
                    label: 'Students Enrolled',
                    data: trends.map(item => item.studentsEnrolled),
                    borderColor: chartBorderColors[1],
                    backgroundColor: chartColors[1],
                    fill: true,
                    tension: 0.4
                }
            ]
        };
    };

    const renderAnalyticsDashboard = () => {
        if (!analytics) return null;

        const { summary, monthlyTrends, subjectDistribution, creatorInfo } = analytics;

        return (
            <Grid container spacing={3}>
                {/* Creator Info */}
                {creatorInfo && (
                    <Grid item xs={12}>
                        <Card sx={{ mb: 2, background: darkMode ? '#1a1a1a' : '#f8f9fa' }}>
                            <CardContent>
                                <Box display="flex" alignItems="center" gap={2}>
                                    <Avatar 
                                        src={creatorInfo.profileImage}
                                        sx={{ width: 64, height: 64 }}
                                    >
                                        {creatorInfo.name?.[0]}
                                    </Avatar>
                                    <Box>
                                        <Typography variant="h6" fontWeight="bold">
                                            Report Creator: {creatorInfo.name}
                                        </Typography>
                                        <Typography color="text.secondary">
                                            {creatorInfo.role} • {creatorInfo.organization}
                                        </Typography>
                                        <Typography variant="body2" color="primary">
                                            Generated on {new Date(analytics.reportDate).toLocaleDateString()}
                                        </Typography>
                                    </Box>
                                </Box>
                            </CardContent>
                        </Card>
                    </Grid>
                )}

                {/* Summary Statistics */}
                <Grid item xs={12} sm={6} md={3}>
                    {renderStatsCard(
                        "Total Classes",
                        summary.totalClasses,
                        `${summary.activeClasses} active`,
                        <SchoolIcon />,
                        chartBorderColors[0]
                    )}
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                    {renderStatsCard(
                        "Total Students",
                        summary.totalStudents,
                        `${summary.activeStudents} active`,
                        <PeopleIcon />,
                        chartBorderColors[1]
                    )}
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                    {renderStatsCard(
                        "Class Utilization",
                        `${summary.classUtilization}%`,
                        "Active vs Total",
                        <TrendingUpIcon />,
                        chartBorderColors[2]
                    )}
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                    {renderStatsCard(
                        "Student Retention",
                        `${summary.studentRetention}%`,
                        "Active enrollments",
                        <CheckCircleIcon />,
                        chartBorderColors[3]
                    )}
                </Grid>

                {/* Monthly Trends Chart */}
                <Grid item xs={12} md={8}>
                    <Card>
                        <CardContent>
                            <Typography variant="h6" gutterBottom>
                                <TimelineIcon sx={{ mr: 1, verticalAlign: 'middle' }} />
                                Monthly Trends (Last 6 Months)
                            </Typography>
                            <Box sx={{ height: 300 }}>
                                <Line 
                                    data={createLineChartData(monthlyTrends)} 
                                    options={chartOptions}
                                />
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>

                {/* Subject Distribution */}
                <Grid item xs={12} md={4}>
                    <Card>
                        <CardContent>
                            <Typography variant="h6" gutterBottom>
                                <BookmarkIcon sx={{ mr: 1, verticalAlign: 'middle' }} />
                                Subject Distribution
                            </Typography>
                            <Box sx={{ height: 300 }}>
                                <Doughnut 
                                    data={createChartData(subjectDistribution, 'subject', 'count', 'Classes')}
                                    options={pieOptions}
                                />
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>
        );
    };

    const renderClassesReport = () => {
        if (!classesReport) return null;

        const { classes, summary } = classesReport;

        return (
            <Grid container spacing={3}>
                {/* Summary Cards */}
                <Grid item xs={12} sm={6} md={3}>
                    {renderStatsCard(
                        "Total Classes",
                        summary.totalClasses,
                        `This ${period}`,
                        <SchoolIcon />,
                        chartBorderColors[0]
                    )}
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                    {renderStatsCard(
                        "Total Enrollments",
                        summary.totalEnrollments,
                        "All classes",
                        <GroupIcon />,
                        chartBorderColors[1]
                    )}
                </Grid>

                {/* Subject Distribution Chart */}
                <Grid item xs={12} md={6}>
                    <Card>
                        <CardContent>
                            <Typography variant="h6" gutterBottom>Subject Distribution</Typography>
                            <Box sx={{ height: 300 }}>
                                <Bar 
                                    data={createChartData(summary.subjectDistribution, 'subject', 'count', 'Classes')}
                                    options={chartOptions}
                                />
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>

                {/* Status Distribution Chart */}
                <Grid item xs={12} md={6}>
                    <Card>
                        <CardContent>
                            <Typography variant="h6" gutterBottom>Status Distribution</Typography>
                            <Box sx={{ height: 300 }}>
                                <Pie 
                                    data={createChartData(summary.statusDistribution, 'status', 'count', 'Classes')}
                                    options={pieOptions}
                                />
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>

                {/* Classes Table */}
                <Grid item xs={12}>
                    <Card>
                        <CardContent>
                            <Typography variant="h6" gutterBottom>Classes Details</Typography>
                            <TableContainer>
                                <Table>
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>Class Name</TableCell>
                                            <TableCell>Subject</TableCell>
                                            <TableCell>Teacher Admin</TableCell>
                                            <TableCell>Enrollments</TableCell>
                                            <TableCell>Materials</TableCell>
                                            <TableCell>Avg Attendance</TableCell>
                                            <TableCell>Status</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {classes.map((classItem) => (
                                            <TableRow key={classItem.class_id}>
                                                <TableCell>{String(classItem.class_name || '')}</TableCell>
                                                <TableCell>{String(classItem.subject || '')}</TableCell>
                                                <TableCell>
                                                    {String(classItem.teacherAdmin?.teacherAdminDetail?.full_name || 'N/A')}
                                                </TableCell>
                                                <TableCell>
                                                    {String(classItem.enrollmentStats?.reduce((sum, stat) => sum + parseInt(stat.count), 0) || 0)}
                                                </TableCell>
                                                <TableCell>{String(classItem.materialsCount || 0)}</TableCell>
                                                <TableCell>{String(classItem.averageAttendance || 0)}%</TableCell>
                                                <TableCell>
                                                    <Chip 
                                                        label={String(classItem.status || '')} 
                                                        color={classItem.status === 'active' ? 'success' : 'default'}
                                                        size="small"
                                                    />
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>
        );
    };

    const renderStudentsReport = () => {
        if (!studentsReport) return null;

        const { students, summary } = studentsReport;

        return (
            <Grid container spacing={3}>
                {/* Summary Cards */}
                <Grid item xs={12} sm={6} md={4}>
                    {renderStatsCard(
                        "Total Students",
                        summary.totalStudents,
                        `This ${period}`,
                        <PeopleIcon />,
                        chartBorderColors[0]
                    )}
                </Grid>
                <Grid item xs={12} sm={6} md={4}>
                    {renderStatsCard(
                        "Avg Attendance",
                        `${summary.averageAttendanceRate}%`,
                        "All students",
                        <ScheduleIcon />,
                        chartBorderColors[1]
                    )}
                </Grid>

                {/* Enrollment Status Chart */}
                <Grid item xs={12} md={6}>
                    <Card>
                        <CardContent>
                            <Typography variant="h6" gutterBottom>Enrollment Status</Typography>
                            <Box sx={{ height: 300 }}>
                                <Pie 
                                    data={createChartData(summary.enrollmentsByStatus, 'enrollment_status', 'count', 'Students')}
                                    options={pieOptions}
                                />
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>

                {/* Enrollment Type Chart */}
                <Grid item xs={12} md={6}>
                    <Card>
                        <CardContent>
                            <Typography variant="h6" gutterBottom>Enrollment Type</Typography>
                            <Box sx={{ height: 300 }}>
                                <Bar 
                                    data={createChartData(summary.enrollmentsByType, 'enrollment_type', 'count', 'Students')}
                                    options={chartOptions}
                                />
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>

                {/* Students Table */}
                <Grid item xs={12}>
                    <Card>
                        <CardContent>
                            <Typography variant="h6" gutterBottom>Students Details</Typography>
                            <TableContainer>
                                <Table>
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>Student</TableCell>
                                            <TableCell>Class</TableCell>
                                            <TableCell>Teacher Admin</TableCell>
                                            <TableCell>Attendance Rate</TableCell>
                                            <TableCell>Total Classes</TableCell>
                                            <TableCell>Status</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {students.slice(0, 10).map((enrollment) => (
                                            <TableRow key={enrollment.id}>
                                                <TableCell>
                                                    <Box display="flex" alignItems="center" gap={1}>
                                                        <Avatar 
                                                            src={enrollment.student.studentDetail?.profile_image}
                                                            sx={{ width: 32, height: 32 }}
                                                        >
                                                            {enrollment.student.studentDetail?.full_name?.[0] || enrollment.student.username?.[0]}
                                                        </Avatar>
                                                        <Box>
                                                            <Typography variant="body2" fontWeight="medium">
                                                                {enrollment.student.studentDetail?.full_name || enrollment.student.username}
                                                            </Typography>
                                                            <Typography variant="caption" color="text.secondary">
                                                                {enrollment.student.email}
                                                            </Typography>
                                                        </Box>
                                                    </Box>
                                                </TableCell>
                                                <TableCell>{String(enrollment.class.class_name || '')}</TableCell>
                                                <TableCell>
                                                    {String(enrollment.class.teacherAdmin?.teacherAdminDetail?.full_name || 'N/A')}
                                                </TableCell>
                                                <TableCell>
                                                    <Box display="flex" alignItems="center" gap={1}>
                                                        <LinearProgress 
                                                            variant="determinate" 
                                                            value={enrollment.metrics.attendanceRate || 0}
                                                            sx={{ width: 50, height: 6 }}
                                                        />
                                                        <Typography variant="body2">
                                                            {String(enrollment.metrics.attendanceRate || 0)}%
                                                        </Typography>
                                                    </Box>
                                                </TableCell>
                                                <TableCell>{String(enrollment.metrics.totalClasses || 0)}</TableCell>
                                                <TableCell>
                                                    <Chip 
                                                        label={String(enrollment.enrollment_status || '')} 
                                                        color={enrollment.enrollment_status === 'active' ? 'success' : 'default'}
                                                        size="small"
                                                    />
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                            {students.length > 10 && (
                                <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                                    Showing 10 of {students.length} students
                                </Typography>
                            )}
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>
        );
    };

    return (
        <Box sx={{ px: { xs: 2, md: 3 }, pb: 3 }}>
            {/* Header - Matches Super Admin & Sub Admin */}
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    justifyContent: 'space-between',
                    alignItems: { xs: 'stretch', sm: 'center' },
                    mb: 3,
                    p: { xs: 2.5, sm: 3 },
                    backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                    borderRadius: '16px',
                    border: '1px solid var(--org-card-border, #E2E8F0)',
                    boxShadow: darkMode
                        ? '0 8px 24px rgba(0, 0, 0, 0.28)'
                        : '0 4px 20px rgba(15, 23, 42, 0.05)',
                    gap: 2,
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Avatar
                        sx={{
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                            width: { xs: 48, sm: 54 },
                            height: { xs: 48, sm: 54 },
                            borderRadius: '14px',
                            boxShadow: '0 8px 20px var(--org-primary-shadow, rgba(79, 70, 229, 0.3))',
                        }}
                    >
                        <AssessmentIcon sx={{ color: 'var(--org-primary-text, #FFFFFF)', fontSize: { xs: 24, sm: 28 } }} />
                    </Avatar>
                    <Box>
                        <Typography
                            variant="h4"
                            sx={{
                                fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                                color: darkMode ? '#F8FAFC' : '#0F172A',
                                fontWeight: 800,
                                mb: 0.5,
                                fontSize: { xs: '1.4rem', sm: '1.75rem', md: '2rem' },
                            }}
                        >
                            Reports &amp; Analytics
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{
                                color: darkMode ? '#94A3B8' : '#64748B',
                                fontSize: { xs: '0.875rem', sm: '0.95rem' },
                            }}
                        >
                            Generate comprehensive analytics and reports based on your classes and students
                        </Typography>
                    </Box>
                </Box>
                <Box display="flex" gap={1.5} alignItems="center" flexWrap="wrap">
                    <Button
                        variant="outlined"
                        startIcon={<RefreshIcon />}
                        onClick={handleGenerateReport}
                        disabled={loading}
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 600,
                            borderColor: 'var(--org-primary, #4F46E5)',
                            color: 'var(--org-primary, #4F46E5)',
                        }}
                    >
                        Refresh
                    </Button>
                    <Button
                        variant="contained"
                        startIcon={downloadLoading ? <CircularProgress size={20} color="inherit" /> : <DownloadIcon />}
                        onClick={handleDownloadReport}
                        disabled={loading || downloadLoading}
                        sx={{
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                            color: 'var(--org-primary-text, #FFFFFF)',
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                            px: 2.5,
                            boxShadow: '0 6px 16px var(--org-primary-shadow, rgba(79, 70, 229, 0.28))',
                            '&:hover': {
                                background: 'linear-gradient(135deg, var(--org-primary-dark, #4338CA) 0%, var(--org-primary, #4F46E5) 100%)',
                            },
                        }}
                    >
                        {downloadLoading ? 'Generating...' : 'Download PDF'}
                    </Button>
                </Box>
            </Box>

            {/* Filters - Matches Super Admin Filter Bar */}
            <Card
                elevation={0}
                sx={{
                    mb: 3,
                    backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                    borderRadius: '16px',
                    border: '1px solid var(--org-card-border, #E2E8F0)',
                    boxShadow: darkMode
                        ? '0 8px 24px rgba(0, 0, 0, 0.28)'
                        : '0 4px 20px rgba(15, 23, 42, 0.05)',
                }}
            >
                <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
                    <Grid container spacing={2} alignItems="center">
                        <Grid item xs={12} sm={6} md={3}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Report Type</InputLabel>
                                <Select
                                    value={selectedReport}
                                    onChange={(e) => setSelectedReport(e.target.value)}
                                    label="Report Type"
                                    sx={{ borderRadius: '10px' }}
                                >
                                    <MenuItem value="analytics">Dashboard Analytics</MenuItem>
                                    <MenuItem value="classes">Classes Report</MenuItem>
                                    <MenuItem value="students">Students Report</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>
                        {selectedReport !== 'analytics' && (
                            <>
                                <Grid item xs={12} sm={6} md={2}>
                                    <FormControl fullWidth size="small">
                                        <InputLabel>Period</InputLabel>
                                        <Select
                                            value={period}
                                            onChange={(e) => setPeriod(e.target.value)}
                                            label="Period"
                                            sx={{ borderRadius: '10px' }}
                                        >
                                            <MenuItem value="monthly">Monthly</MenuItem>
                                            <MenuItem value="annual">Annual</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Grid>
                                <Grid item xs={12} sm={6} md={2}>
                                    <FormControl fullWidth size="small">
                                        <InputLabel>Year</InputLabel>
                                        <Select
                                            value={year}
                                            onChange={(e) => setYear(e.target.value)}
                                            label="Year"
                                            sx={{ borderRadius: '10px' }}
                                        >
                                            {[new Date().getFullYear(), new Date().getFullYear() - 1, new Date().getFullYear() - 2].map(y => (
                                                <MenuItem key={y} value={y}>{y}</MenuItem>
                                            ))}
                                        </Select>
                                    </FormControl>
                                </Grid>
                                {period === 'monthly' && (
                                    <Grid item xs={12} sm={6} md={2}>
                                        <FormControl fullWidth size="small">
                                            <InputLabel>Month</InputLabel>
                                            <Select
                                                value={month}
                                                onChange={(e) => setMonth(e.target.value)}
                                                label="Month"
                                                sx={{ borderRadius: '10px' }}
                                            >
                                                {Array.from({length: 12}, (_, i) => (
                                                    <MenuItem key={i+1} value={i+1}>
                                                        {new Date(0, i).toLocaleString('default', { month: 'long' })}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        </FormControl>
                                    </Grid>
                                )}
                            </>
                        )}
                    </Grid>
                </CardContent>
            </Card>

            {/* Loading */}
            {loading && (
                <Box display="flex" justifyContent="center" my={4}>
                    <CircularProgress />
                </Box>
            )}

            {/* Automatic Written Report */}
            {autoReport && (
                <Card
                    elevation={0}
                    sx={{
                        mb: 3,
                        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                        borderRadius: '16px',
                        border: '1px solid var(--org-card-border, #E2E8F0)',
                        boxShadow: darkMode
                            ? '0 8px 24px rgba(0, 0, 0, 0.28)'
                            : '0 4px 20px rgba(15, 23, 42, 0.05)',
                    }}
                >
                    <CardContent>
                        <Box display="flex" alignItems="center" justifyContent="space-between" mb={2}>
                            <Typography variant="h5" fontWeight="bold">
                                📝 {autoReport.title}
                            </Typography>
                            <Chip 
                                label={`Generated: ${autoReport.generatedDate}`} 
                                color="primary" 
                                variant="outlined"
                            />
                        </Box>
                        
                        {/* Executive Summary */}
                        <Box mb={3}>
                            <Typography variant="h6" fontWeight="bold" color="primary" gutterBottom>
                                📋 Executive Summary
                            </Typography>
                            <Typography variant="body1" paragraph>
                                {autoReport.executiveSummary}
                            </Typography>
                        </Box>

                        {/* Detailed Analysis */}
                        <Box mb={3}>
                            <Typography variant="h6" fontWeight="bold" color="primary" gutterBottom>
                                🔍 Detailed Analysis
                            </Typography>
                            <Typography 
                                variant="body1" 
                                component="div"
                                sx={{ 
                                    whiteSpace: 'pre-line',
                                    '& strong': { fontWeight: 'bold' }
                                }}
                            >
                                {autoReport.detailedAnalysis}
                            </Typography>
                        </Box>

                        {/* Key Findings */}
                        <Box mb={3}>
                            <Typography variant="h6" fontWeight="bold" color="primary" gutterBottom>
                                🎯 Key Findings
                            </Typography>
                            <Grid container spacing={1}>
                                {autoReport.keyFindings.map((finding, index) => (
                                    <Grid item xs={12} md={6} key={index}>
                                        <Card variant="outlined" sx={{ p: 2, height: '100%' }}>
                                            <Typography variant="body2">
                                                • {finding}
                                            </Typography>
                                        </Card>
                                    </Grid>
                                ))}
                            </Grid>
                        </Box>

                        {/* Recommendations */}
                        {autoReport.recommendations.length > 0 && (
                            <Box mb={3}>
                                <Typography variant="h6" fontWeight="bold" color="primary" gutterBottom>
                                    💡 Strategic Recommendations
                                </Typography>
                                <Grid container spacing={2}>
                                    {autoReport.recommendations.map((rec, index) => (
                                        <Grid item xs={12} key={index}>
                                            <Alert severity="info" sx={{ '& .MuiAlert-message': { width: '100%' } }}>
                                                <Typography variant="body2" component="div">
                                                    {rec}
                                                </Typography>
                                            </Alert>
                                        </Grid>
                                    ))}
                                </Grid>
                            </Box>
                        )}

                        {/* Future Predictions */}
                        {autoReport.futurePredictions.length > 0 && (
                            <Box>
                                <Typography variant="h6" fontWeight="bold" color="primary" gutterBottom>
                                    🔮 Future Predictions & Insights
                                </Typography>
                                <Grid container spacing={2}>
                                    {autoReport.futurePredictions.map((prediction, index) => (
                                        <Grid item xs={12} md={4} key={index}>
                                            <Card variant="outlined" sx={{ p: 2, height: '100%', bgcolor: 'action.hover' }}>
                                                <Typography variant="body2">
                                                    {prediction}
                                                </Typography>
                                            </Card>
                                        </Grid>
                                    ))}
                                </Grid>
                            </Box>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Report Generation Loading */}
            {reportGenerating && (
                <Card sx={{ mb: 3 }}>
                    <CardContent>
                        <Box display="flex" alignItems="center" gap={2}>
                            <CircularProgress size={24} />
                            <Typography variant="h6">
                                🤖 AI is analyzing your data and writing comprehensive report...
                            </Typography>
                        </Box>
                        <LinearProgress sx={{ mt: 2 }} />
                    </CardContent>
                </Card>
            )}

            {/* AI Insights */}
            {aiInsights && aiInsights.length > 0 && (
                <Card sx={{ mb: 3 }}>
                    <CardContent>
                        <Typography variant="h6" gutterBottom>
                            🤖 AI-Powered Insights
                        </Typography>
                        <Grid container spacing={2}>
                            {aiInsights.map((insight, index) => (
                                <Grid item xs={12} md={6} key={index}>
                                    <Alert 
                                        severity={insight.type} 
                                        sx={{ 
                                            '& .MuiAlert-icon': { alignItems: 'center' },
                                            '& .MuiAlert-message': { width: '100%' }
                                        }}
                                    >
                                        <Typography variant="subtitle2" fontWeight="bold">
                                            {insight.title}
                                        </Typography>
                                        <Typography variant="body2">
                                            {insight.description}
                                        </Typography>
                                    </Alert>
                                </Grid>
                            ))}
                        </Grid>
                    </CardContent>
                </Card>
            )}

            {/* Content */}
            {!loading && (
                <div id="report-content">
                    {selectedReport === 'analytics' && renderAnalyticsDashboard()}
                    {selectedReport === 'classes' && renderClassesReport()}
                    {selectedReport === 'students' && renderStudentsReport()}
                </div>
            )}

            {/* Preview Dialog */}
            <Dialog 
                open={previewDialog} 
                onClose={() => setPreviewDialog(false)}
                maxWidth="lg"
                fullWidth
            >
                <DialogTitle>Report Preview</DialogTitle>
                <DialogContent>
                    {/* Preview content would go here */}
                    <Typography>Report preview functionality would be implemented here</Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setPreviewDialog(false)}>Close</Button>
                    <Button variant="contained" onClick={handleDownloadReport}>
                        Download
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default Reports; 