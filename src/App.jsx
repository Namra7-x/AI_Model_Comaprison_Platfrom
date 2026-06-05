import { Route, Routes } from 'react-router';
import Home from './components/home';
import './index.css';
import Models from './components/models';
import Compare from './components/compare';
import Leaderboard from './components/leaderboard';
import Favourites from './components/favourites';
import Navbar from './components/Navbar';

function App() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path='/' element={<Home />} />
        <Route path='/models' element={<Models />} />
        <Route path='/models/:provider/:modelId' element={<Models />} />
        <Route path='/compare' element={<Compare />} />
        <Route path='/leaderboard' element={<Leaderboard />} />
        <Route path='/favourites' element={<Favourites />} />
      </Routes>
    </>
  )
}

export default App
