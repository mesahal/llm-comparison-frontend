# AI Model Comparison Frontend

A React TypeScript application that allows users to compare responses from multiple AI models (Llama, Phi, and Gemma) side by side.

## Features

### 🚀 Model Comparison
- **Concurrent API Calls**: All three models are called simultaneously using `Promise.all()` for faster comparison
- **Side-by-Side Layout**: Responses are displayed in a responsive grid layout
- **Real-time Updates**: Individual loading states and error handling for each model

### 📁 File Upload Support
- **Multiple File Types**: Supports images, PDFs, and various document formats
- **Drag & Drop**: Intuitive file upload with drag and drop functionality
- **File Preview**: Image previews and file type indicators
- **Multimodal Queries**: Upload files and ask questions about their content

### 🎨 Enhanced UI/UX
- **Loading States**: Individual loading indicators for each model
- **Error Handling**: Graceful error handling with retry functionality
- **Response Comparison**: Copy-to-clipboard, response length, and timing metrics
- **Comparison Summary**: Statistics showing average response times and lengths
- **Responsive Design**: Works on desktop, tablet, and mobile devices

### ♿ Accessibility
- **ARIA Labels**: Proper accessibility labels for screen readers
- **Keyboard Navigation**: Full keyboard support for all interactive elements
- **Semantic HTML**: Proper semantic structure for better accessibility

## API Integration

The application integrates with the backend API endpoint:
- **Endpoint**: `POST /chat/ask`
- **Parameters**:
  - `question` (required): The user's question
  - `model` (optional): Model name - "llama", "phi", or "gemma"
  - `files` (optional): File uploads for multimodal queries

## Getting Started

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Start Development Server**:
   ```bash
   npm run dev
   ```

3. **Build for Production**:
   ```bash
   npm run build
   ```

## Usage

1. **Upload Files**: Drag and drop files or click to browse
2. **Ask a Question**: Enter your question in the text area
3. **Compare Models**: Click "Compare All Models" to get responses from all three AI models
4. **Review Results**: Compare responses side by side with timing and length metrics
5. **Copy Responses**: Use the copy button to copy individual responses to clipboard

## Technology Stack

- **React 18** with TypeScript
- **Vite** for build tooling
- **Tailwind CSS** for styling
- **Lucide React** for icons
- **Modern ES6+** features

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## Development

The project uses modern React patterns including:
- Functional components with hooks
- TypeScript for type safety
- Concurrent API calls for performance
- Responsive design principles
- Accessibility best practices

# llm-comparison-frontend
