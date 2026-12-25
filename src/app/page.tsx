import { Closing } from "@/components/Closing";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { Inside } from "@/components/Inside";
import { Keypad } from "@/components/Keypad";
import { PlansTeaser } from "@/components/PlansTeaser";
import { Shelf } from "@/components/Shelf";
import { Stage } from "@/components/Stage";
import { Studio } from "@/components/Studio";
import { LogoDefs } from "@/brand/Logo";
import { ExperienceProvider } from "@/components/Experience";

export default function Home() {
  return (
    <ExperienceProvider>
      <LogoDefs />
      <a href="#teclado" className="skip">
        Pular para os serviços
      </a>
      <Stage />
      <Header />
      <main>
        <Hero />
        <Keypad />
        <div className="room">
          <div className="slot" data-slot="1" />
          <Inside />
          <Studio />
        </div>
        <Shelf />
        <PlansTeaser />
      </main>
      <Closing />
    </ExperienceProvider>
  );
}
