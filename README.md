# SEO Content Optimizer

An AI-powered tool to analyze and optimize blog content for better search engine rankings. Built with Next.js and powered by Gatewayz AI.

## Features

- **SEO Analysis**: Paste your blog draft and get detailed SEO insights including:
  - Keyword extraction and recommendations
  - SEO score (0-100)
  - Suggested optimized title
  - Meta description recommendations
  - Heading structure analysis
  - Content issues identification

- **AI-Powered Optimization**: Automatically rewrite your content to:
  - Incorporate target keywords naturally
  - Improve heading structure
  - Enhance readability
  - Fix SEO issues
  - Maintain your original message

- **User-Friendly Interface**:
  - Clean, modern UI with tabs
  - Real-time analysis
  - Copy-to-clipboard functionality
  - Responsive design

## Setup

1. **Install Dependencies**:
   ```bash
   bun install
   ```

2. **Configure API Key**:
   - Edit `.env` file in the root directory
   - Add your Gatewayz API key:
     ```
     GATEWAYZ_API_KEY=your_actual_api_key_here
     ```

3. **Run Development Server**:
   ```bash
   bun run dev
   ```

4. **Open in Browser**:
   Navigate to [http://localhost:3000](http://localhost:3000)

## How to Use

1. **Input Content**:
   - Paste your blog draft or article in the text area
   - Click "Analyze SEO"

2. **Review Analysis**:
   - Check your SEO score
   - Review keyword recommendations
   - See suggested title and meta description
   - Identify content issues

3. **Optimize Content**:
   - Click "Generate Optimized Version"
   - Review the AI-rewritten content
   - See what changes were made
   - Copy the optimized content

4. **Iterate**:
   - You can analyze the optimized content again
   - Make further improvements as needed

## API Integration

This app uses the Gatewayz AI API with the following endpoints:

- **Chat Completions**: For SEO analysis and content optimization using `meta-llama/llama-3.3-70b-instruct` model
- **Base URL**: `https://api.gatewayz.ai`

## Technology Stack

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **UI Components**: Radix UI primitives
- **AI Provider**: Gatewayz AI
- **Icons**: Lucide React

## File Structure

```
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── analyze-seo/
│   │   │   │   └── route.ts       # SEO analysis endpoint
│   │   │   └── optimize-content/
│   │   │       └── route.ts       # Content optimization endpoint
│   │   ├── page.tsx               # Main UI component
│   │   └── layout.tsx             # Root layout
│   └── components/
│       └── ui/                    # Reusable UI components
├── .env                           # Environment variables
└── package.json
```

## Key Features Explained

### SEO Analysis
The AI analyzes your content for:
- Relevant keywords (primary and long-tail)
- Title optimization (50-60 characters)
- Meta description (150-160 characters)
- Proper heading hierarchy (H1, H2, H3)
- Content length and readability
- Keyword density
- Internal linking opportunities

### Content Optimization
The AI rewrites your content to:
- Naturally incorporate target keywords
- Restructure with proper headings
- Improve readability
- Address all identified issues
- Maintain your original message and tone

## Environment Variables

- `GATEWAYZ_API_KEY`: Your Gatewayz API key (required)

## License

This project is built for demonstration purposes using Gatewayz AI.
# seo-content-optimizer
