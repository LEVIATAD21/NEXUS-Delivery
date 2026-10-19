# NEXUS Delivery

Frontend-only mobile prototype for Android and iOS. Customer experience only; no backend, database, server API, real authentication, or real payment processing.

## Stack

- React Native + Expo
- TypeScript
- Local mock data and in-memory UI state

## Run locally

1. Install Node.js (LTS) and npm.
2. Install dependencies with `npm install`.
3. Start Expo with `npx expo start`.
4. Scan the QR code with Expo Go, or launch an Android/iOS simulator.

## Demo scope

- Home, search, categories, restaurant listings and menu
- Favorites and cart interactions
- Address and checkout flows
- Pix, card and cash payment selection in demo mode only
- Simulated order confirmation and tracking
- Orders, profile, notifications and help screens

## Important

This repository intentionally contains no backend. All restaurant, product, order and profile data are demonstration data. Do not enter real card details or treat payment/tracking states as real transactions. Before production, integrate a secure backend, real identity provider and payment gateway, then review privacy, consumer protection, tax and delivery requirements.
