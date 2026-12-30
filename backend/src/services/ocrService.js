const Tesseract = require('tesseract.js');
const fs = require('fs');
const path = require('path');

class OCRService {
    constructor() {
        this.worker = null;
    }

    async initializeWorker() {
        if (!this.worker) {
            this.worker = await Tesseract.createWorker('sin');
        }
        return this.worker;
    }

    async extractQuestionsFromImage(imagePath) {
        try {
            const worker = await this.initializeWorker();
            
            console.log('Starting OCR extraction...');
            const { data: { text } } = await worker.recognize(imagePath);
            console.log('OCR completed, processing text...');
            
            return this.parseQuestionsFromText(text);
        } catch (error) {
            console.error('OCR Error:', error);
            throw new Error('Failed to extract text from image');
        }
    }

    async extractQuestionsFromPDF(pdfPath) {
        try {
            // For now, use pdf-parse and then OCR if needed
            // In future, you could add pdf2pic to convert PDF pages to images for OCR
            const pdf = require('pdf-parse');
            const fs = require('fs').promises;
            
            const dataBuffer = await fs.readFile(pdfPath);
            const pdfData = await pdf(dataBuffer);
            let text = pdfData.text;
            
            // Normalize Unicode for Sinhala
            text = text.normalize('NFC');
            
            console.log('PDF OCR extraction - text length:', text.length);
            console.log('First 200 chars:', text.substring(0, 200));
            
            return this.parseQuestionsFromText(text);
        } catch (error) {
            console.error('PDF OCR Error:', error);
            throw new Error('Failed to extract text from PDF using OCR');
        }
    }

    parseQuestionsFromText(text) {
        console.log('=== OCR SERVICE PARSING SINHALA TEXT WITH POINTS ===');
        console.log('Total text length:', text.length);
        console.log('First 300 characters:');
        console.log(text.substring(0, 300));
        
        const questions = [];
        const lines = text.split('\n').filter(line => line.trim());
        console.log('Total lines after filtering:', lines.length);
        
        let currentQuestion = null;
        let currentOptions = [];
        let currentUnitName = '';
        let currentCorrectAnswer = '';
        let currentUnitPoints = 0;
        let currentQuestionPoints = 0;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            
            // Log every few lines to see what we're processing
            if (i % 5 === 0 || line.includes('[') || line.includes('(')) {
                console.log(`OCR Line ${i}: "${line}"`);
            }
            
            // Check for compact format [unit,answer,point] - perfect for Sinhala
            let unitMatch = line.match(/\[\s*([^,\]]+)\s*,\s*([A-E1-5])\s*,\s*(\d+)\s*\]/);
            if (!unitMatch) {
                // Try more permissive pattern for Sinhala units with different answer formats
                unitMatch = line.match(/\[\s*([^,\]]+)\s*,\s*([^\]]+)\s*,\s*(\d+)\s*\]/);
            }
            if (!unitMatch) {
                // Try without points (backward compatibility)
                unitMatch = line.match(/\[\s*([^,\]]+)\s*,\s*([A-E1-5])\s*\]/);
                if (unitMatch) {
                    currentUnitPoints = 0; // Default points
                }
            }
            if (!unitMatch) {
                // Try without points (backward compatibility) - permissive
                unitMatch = line.match(/\[\s*([^,\]]+)\s*,\s*([^\]]+)\s*\]/);
                if (unitMatch) {
                    currentUnitPoints = 0; // Default points
                }
            }
            
            if (unitMatch) {
                currentUnitName = unitMatch[1].trim();
                currentCorrectAnswer = unitMatch[2].trim();
                currentUnitPoints = unitMatch[3] ? parseInt(unitMatch[3]) : 0;
                console.log('✓ OCR Found [unit,answer,point]:', currentUnitName, '/', currentCorrectAnswer, '/', currentUnitPoints);
                continue;
            }

            // Check for question number (e.g., "1. Question text")
            let questionMatch = line.match(/^(\d+)\.\s*(.+)$/);
            
            if (questionMatch) {
                // Save previous question if exists
                if (currentQuestion) {
                    questions.push({
                        ...currentQuestion,
                        options: currentOptions,
                        unitName: currentUnitName,
                        correctAnswer: currentCorrectAnswer,
                        unitPoints: currentUnitPoints,
                        questionPoints: currentUnitPoints // Use unit points for each question
                    });
                }

                // Start new question
                currentQuestion = {
                    questionNumber: parseInt(questionMatch[1]),
                    questionText: questionMatch[2].trim()
                };
                currentQuestionPoints = currentUnitPoints; // Use unit points
                currentOptions = [];
                continue;
            }

            // Check for options (e.g., "(1)", "(2)", "(3)", "(4)", "(5)" or "(A)", "(B)", "(C)", "(D)", "(E)")
            // Also handle Sinhala text with different formats
            let optionMatch = line.match(/^\(([A-E1-5])\)\s*(.+)$/);
            if (!optionMatch) {
                // Try alternative formats for Sinhala
                optionMatch = line.match(/^([A-E1-5])\)\s*(.+)$/);
            }
            if (!optionMatch) {
                // Try with dots
                optionMatch = line.match(/^([A-E1-5])\.\s*(.+)$/);
            }
            if (!optionMatch) {
                // Try with spaces
                optionMatch = line.match(/^([A-E1-5])\s+(.+)$/);
            }
            
            if (optionMatch && currentQuestion) {
                currentOptions.push({
                    optionNumber: optionMatch[1],
                    optionText: optionMatch[2].trim()
                });
            }
        }

        // Add the last question
        if (currentQuestion) {
            questions.push({
                ...currentQuestion,
                options: currentOptions,
                unitName: currentUnitName,
                correctAnswer: currentCorrectAnswer,
                unitPoints: currentUnitPoints,
                questionPoints: currentQuestionPoints
            });
        }

        console.log(`Extracted ${questions.length} questions`);
        
        // Debug: Log the first few questions if any were found
        if (questions.length > 0) {
            console.log('Sample question:', JSON.stringify(questions[0], null, 2));
        } else {
            console.log('No questions found. Raw text sample:', text.substring(0, 500));
        }
        
        return questions;
    }

    // Clean question text for student display (remove unit identifiers)
    cleanQuestionTextForStudent(questionText) {
        // Remove any remaining unit identifiers that might be in the question text
        return questionText.replace(/\[[^,\]]+,\d+\]/g, '').trim();
    }

    async extractQuestionsFromPDF(pdfPath) {
        try {
            // Read PDF file and extract text directly
            const pdf = require('pdf-parse');
            const fs = require('fs');
            
            const dataBuffer = await fs.promises.readFile(pdfPath);
            const pdfData = await pdf(dataBuffer);
            const text = pdfData.text;
            
            console.log('PDF text extracted, processing questions...');
            console.log('PDF text length:', text.length);
            console.log('First 200 characters:', text.substring(0, 200));
            return this.parseQuestionsFromText(text);
        } catch (error) {
            console.error('PDF extraction error:', error);
            throw new Error('Failed to extract text from PDF file');
        }
    }

    async extractQuestions(filePath) {
        const ext = path.extname(filePath).toLowerCase();
        
        if (['.jpg', '.jpeg', '.png', '.bmp', '.tiff'].includes(ext)) {
            return await this.extractQuestionsFromImage(filePath);
        } else if (ext === '.pdf') {
            return await this.extractQuestionsFromPDF(filePath);
        } else {
            throw new Error('Unsupported file format. Please upload JPG, PNG, or PDF.');
        }
    }

    async terminate() {
        if (this.worker) {
            await this.worker.terminate();
            this.worker = null;
        }
    }
}

module.exports = new OCRService(); 