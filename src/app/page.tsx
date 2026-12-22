import { Closing } from "@/components/Closing";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { Keypad } from "@/components/Keypad";
import { Shelf } from "@/components/Shelf";
import { LogoDefs } from "@/brand/Logo";
import { ExperienceProvider } from "@/components/Experience";

export default function Home() {
  return (
    <ExperienceProvider>
      <LogoDefs />
      <a href="#teclado" className="skip">
        Pular para os serviços
      </a>
      <Header />
      <main>
        <Hero />
        <Keypad />
        <Shelf />
      </main>
      <Closing />
    </ExperienceProvider>
  );
}
