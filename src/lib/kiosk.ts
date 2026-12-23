"use client";
import { createContext, useContext } from "react";

/** true na tela da loja física: some o que abriria outro site ou o WhatsApp da própria tela, e o QR Code toma o lugar. */
export const Kiosk = createContext(false);
export const useKiosk = () => useContext(Kiosk);
