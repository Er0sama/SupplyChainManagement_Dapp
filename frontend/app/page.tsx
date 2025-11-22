'use client';

import { useState, useEffect } from 'react';
import {
  Package,
  Truck,
  Store,
  ShoppingCart,
  Wallet,
  Settings,
  LogOut,
  AlertCircle,
  CheckCircle,
  Clock,
  Users
} from 'lucide-react';
import * as contract from '@/lib/contract';
import ActionsPanel from '@/components/ActionsPanel';
import ProductsPanel from '@/components/ProductsPanel';
import BalancesPanel from '@/components/BalancesPanel';
import ProductAuditTrail from '@/components/ProductAuditTrail';

export default function Home() {
  const [walletAddress, setWalletAddress] = useState<string>('');
  const [userRole, setUserRole] = useState<contract.Role | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Connect wallet on page load
  useEffect(() => {
    handleConnectWallet();
  }, []);

  const handleConnectWallet = async () => {
    try {
      setLoading(true);
      setError('');
      const address = await contract.connectWallet();
      setWalletAddress(address);

      // Get user role
      const role = await contract.getUserRole(address);
      setUserRole(role);

      // Check if owner
      const ownerStatus = await contract.isOwner(address);
      setIsOwner(ownerStatus);

      setSuccess('Wallet connected successfully!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(contract.parseContractError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = () => {
    setWalletAddress('');
    setUserRole(null);
    setIsOwner(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Header */}
      <header className="bg-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Package className="w-8 h-8 text-blue-600" />
              <h1 className="text-3xl font-bold text-gray-900">Supply Chain Management</h1>
            </div>

            {walletAddress ? (
              <div className="flex items-center space-x-4">
                <div className="text-right">
                  <div className="text-sm text-gray-500">Connected as</div>
                  <div className="font-mono text-sm font-semibold">
                    {walletAddress.substring(0, 6)}...{walletAddress.substring(38)}
                  </div>
                  {userRole !== null && (
                    <div className="text-xs text-blue-600 font-medium">
                      {contract.getRoleName(userRole)}
                      {isOwner && ' (Owner)'}
                    </div>
                  )}
                </div>
                <button
                  onClick={handleDisconnect}
                  className="flex items-center space-x-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Disconnect</span>
                </button>
              </div>
            ) : (
              <button
                onClick={handleConnectWallet}
                disabled={loading}
                className="flex items-center space-x-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
              >
                <Wallet className="w-5 h-5" />
                <span>{loading ? 'Connecting...' : 'Connect Wallet'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Alerts */}
      {error && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4">
          <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded">
            <div className="flex items-start">
              <AlertCircle className="w-5 h-5 text-red-500 mr-2 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-red-700 whitespace-pre-line font-medium">{error}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {success && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4">
          <div className="bg-green-50 border-l-4 border-green-500 p-4 rounded">
            <div className="flex items-center">
              <CheckCircle className="w-5 h-5 text-green-500 mr-2" />
              <p className="text-green-700">{success}</p>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {!walletAddress ? (
          <WelcomeScreen />
        ) : (
          <Dashboard
            walletAddress={walletAddress}
            userRole={userRole}
            isOwner={isOwner}
            setError={setError}
            setSuccess={setSuccess}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white mt-12 border-t">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <p className="text-center text-gray-500 text-sm">
            Built with Next.js, React, Tailwind CSS & Ethers.js | Supply Chain Smart Contract
          </p>
        </div>
      </footer>
    </div>
  );
}

function WelcomeScreen() {
  return (
    <div className="text-center py-12">
      <Package className="w-24 h-24 text-blue-600 mx-auto mb-6" />
      <h2 className="text-4xl font-bold text-gray-900 mb-4">
        Welcome to Supply Chain Management
      </h2>
      <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
        A blockchain-based platform to track products through the entire supply chain from manufacturer to customer
      </p>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 max-w-4xl mx-auto mt-12">
        <FeatureCard
          icon={<Package className="w-8 h-8 text-blue-600" />}
          title="Manufacturer"
          description="Register and track products"
        />
        <FeatureCard
          icon={<Truck className="w-8 h-8 text-green-600" />}
          title="Distributor"
          description="Manage product logistics"
        />
        <FeatureCard
          icon={<Store className="w-8 h-8 text-purple-600" />}
          title="Retailer"
          description="Receive and sell products"
        />
        <FeatureCard
          icon={<ShoppingCart className="w-8 h-8 text-orange-600" />}
          title="Customer"
          description="Purchase and track orders"
        />
      </div>

      <div className="mt-12">
        <p className="text-gray-600 mb-4">Please connect your wallet to get started</p>
      </div>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="bg-white p-6 rounded-lg shadow-md card-hover">
      <div className="mb-4">{icon}</div>
      <h3 className="text-lg font-semibold text-gray-900 mb-2">{title}</h3>
      <p className="text-gray-600 text-sm">{description}</p>
    </div>
  );
}

interface DashboardProps {
  walletAddress: string;
  userRole: contract.Role | null;
  isOwner: boolean;
  setError: (error: string) => void;
  setSuccess: (success: string) => void;
}

function Dashboard({ walletAddress, userRole, isOwner, setError, setSuccess }: DashboardProps) {
  const [activeTab, setActiveTab] = useState<'actions' | 'products' | 'balances' | 'audit'>('actions');
  const [walletBalance, setWalletBalance] = useState<string>('0');

  // Fetch wallet balance
  useEffect(() => {
    async function fetchBalance() {
      try {
        const { provider } = await contract.getProviderAndSigner();
        const balance = await provider.getBalance(walletAddress);
        setWalletBalance(contract.formatEther(balance));
      } catch (error) {
        console.error('Error fetching balance:', error);
      }
    }

    if (walletAddress) {
      fetchBalance();
    }
  }, [walletAddress]);

  return (
    <div className="space-y-6">
      {/* Role-based Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard
          icon={<Users className="w-8 h-8 text-blue-600" />}
          title="Your Role"
          value={userRole !== null ? contract.getRoleName(userRole) : (isOwner ? 'Owner (No Role)' : 'Not Assigned')}
          color="blue"
        />
        <StatCard
          icon={<Package className="w-8 h-8 text-green-600" />}
          title="Contract Address"
          value={`${contract.CONTRACT_ADDRESS.substring(0, 10)}...`}
          color="green"
        />
        <StatCard
          icon={<Wallet className="w-8 h-8 text-purple-600" />}
          title="Wallet Balance"
          value={`${parseFloat(walletBalance).toFixed(4)} POL`}
          color="purple"
        />
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-md">
        <div className="border-b border-gray-200">
          <nav className="flex -mb-px">
            <TabButton
              active={activeTab === 'actions'}
              onClick={() => setActiveTab('actions')}
              icon={<Settings className="w-4 h-4" />}
              label="Actions"
            />
            <TabButton
              active={activeTab === 'products'}
              onClick={() => setActiveTab('products')}
              icon={<Package className="w-4 h-4" />}
              label="Products"
            />
            <TabButton
              active={activeTab === 'balances'}
              onClick={() => setActiveTab('balances')}
              icon={<Wallet className="w-4 h-4" />}
              label="Balances"
            />
            <TabButton
              active={activeTab === 'audit'}
              onClick={() => setActiveTab('audit')}
              icon={<Clock className="w-4 h-4" />}
              label="Audit Trail"
            />
          </nav>
        </div>

        <div className="p-6">
          {activeTab === 'actions' && (
            <ActionsPanel
              walletAddress={walletAddress}
              userRole={userRole}
              isOwner={isOwner}
              setError={setError}
              setSuccess={setSuccess}
            />
          )}
          {activeTab === 'products' && (
            <ProductsPanel setError={setError} setSuccess={setSuccess} />
          )}
          {activeTab === 'balances' && (
            <BalancesPanel walletAddress={walletAddress} setError={setError} />
          )}
          {activeTab === 'audit' && (
            <ProductAuditTrail />
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, title, value, color }: { icon: React.ReactNode; title: string; value: string; color: string }) {
  const colorClasses = {
    blue: 'bg-blue-50 border-blue-200',
    green: 'bg-green-50 border-green-200',
    purple: 'bg-purple-50 border-purple-200',
  };

  return (
    <div className={`${colorClasses[color as keyof typeof colorClasses]} border rounded-lg p-6`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-600 mb-1">{title}</p>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
        </div>
        <div>{icon}</div>
      </div>
    </div>
  );
}

function TabButton({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`${
        active
          ? 'border-blue-500 text-blue-600'
          : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
      } flex items-center space-x-2 py-4 px-6 border-b-2 font-medium text-sm transition-colors`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}


