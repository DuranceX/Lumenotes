# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is an EPUB reader application built with React and Vite. It allows users to upload, organize, and read EPUB files with annotation support (highlighting and underlining).
src/
├── store/                  # 📦 数据存储层 (所有状态管理)
├── hooks/                  # 🪝 逻辑抽象层 (目前为空，预留)
├── views/                  # 📄 页面级组件
├── components/             # 🧩 可复用UI组件
├── constants/              # 🔧 常量配置

## EPUB.js 问题
EPUB.js创建标注时没有添加svg等元素，不要通过查找svg来实现

## Styling Approach

The UI follows an Apple-inspired design system with:
- Glassmorphism effects (`backdrop-filter: blur(20px)`)
- Smooth transitions with cubic-bezier easing
- Minimalist color palette (#007aff for primary actions)
- Consistent spacing and border-radius (6-8px)

## 实现细节
- 在按钮实现中，使用div而不是button标签